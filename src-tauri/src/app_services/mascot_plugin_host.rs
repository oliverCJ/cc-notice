use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::atomic::{AtomicU64, Ordering};

pub const MASCOT_HOST_PROTOCOL_VERSION: &str = "mascot-host/v1";
const MAX_RESTART_BACKOFF_MS: u64 = 30_000;
static HOST_REQUEST_COUNTER: AtomicU64 = AtomicU64::new(1);

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum MascotPluginHostState {
    Stopped,
    Starting,
    Running,
    Degraded,
    Failed,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MascotHostStartRequest {
    pub protocol_version: String,
    pub request_id: String,
    pub plugin_id: String,
    pub plugin_version: String,
    pub nonce: String,
    pub deadline_at_ms: u64,
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
#[serde(
    tag = "type",
    rename_all = "kebab-case",
    rename_all_fields = "camelCase"
)]
pub enum MascotHostMessage {
    Ready {
        protocol_version: String,
        plugin_id: String,
        plugin_version: String,
        nonce: String,
    },
    Diagnostic {
        code: String,
        message: String,
    },
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MascotPluginHostStatus {
    pub plugin_id: String,
    pub plugin_version: String,
    pub state: MascotPluginHostState,
    pub error_code: Option<String>,
    pub error_message: Option<String>,
    pub exit_code: Option<i32>,
    pub next_restart_at_ms: Option<u64>,
    pub crash_count: u32,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct MascotPluginHostError {
    pub code: String,
    pub message: String,
}

#[derive(Default)]
pub struct MascotPluginHostRegistry {
    hosts: HashMap<String, MascotPluginHost>,
}

impl MascotPluginHostRegistry {
    pub fn begin_start(
        &mut self,
        plugin_id: &str,
        plugin_version: &str,
        now_ms: u64,
        timeout_ms: u64,
    ) -> MascotHostStartRequest {
        self.hosts
            .entry(plugin_id.to_string())
            .or_insert_with(|| MascotPluginHost::new(plugin_id, plugin_version))
            .begin_start(now_ms, timeout_ms)
    }

    pub fn status(&self, plugin_id: &str) -> Option<MascotPluginHostStatus> {
        self.hosts.get(plugin_id).map(MascotPluginHost::status)
    }

    pub fn handle_message(
        &mut self,
        plugin_id: &str,
        message: MascotHostMessage,
        now_ms: u64,
    ) -> Result<MascotPluginHostStatus, MascotPluginHostError> {
        let host = self.hosts.get_mut(plugin_id).ok_or_else(|| {
            host_error(
                "MASCOT_HOST_NOT_FOUND",
                "renderer host has not started for plugin",
            )
        })?;
        host.handle_message(message, now_ms)?;
        Ok(host.status())
    }

    pub fn shutdown(&mut self, plugin_id: &str) -> Option<MascotPluginHostStatus> {
        let host = self.hosts.get_mut(plugin_id)?;
        host.shutdown();
        Some(host.status())
    }
}

pub trait RendererHostProcess {
    fn start(&mut self, request: &MascotHostStartRequest) -> Result<(), String>;
    fn stop(&mut self) -> Result<(), String>;
    fn try_exit_code(&mut self) -> Result<Option<i32>, String>;
}

pub struct ManagedMascotPluginHost<P: RendererHostProcess> {
    protocol: MascotPluginHost,
    process: P,
}

impl<P: RendererHostProcess> ManagedMascotPluginHost<P> {
    pub fn new(protocol: MascotPluginHost, process: P) -> Self {
        Self { protocol, process }
    }

    pub fn start(
        &mut self,
        now_ms: u64,
        timeout_ms: u64,
    ) -> Result<MascotHostStartRequest, MascotPluginHostError> {
        let request = self.protocol.begin_start(now_ms, timeout_ms);
        if let Err(error) = self.process.start(&request) {
            let message = format!("renderer host process failed to start: {error}");
            return self
                .protocol
                .fail("MASCOT_HOST_PROCESS_START_FAILED", &message)
                .map(|()| request);
        }
        Ok(request)
    }

    pub fn poll(&mut self, now_ms: u64) -> Result<MascotPluginHostStatus, MascotPluginHostError> {
        if let Some(exit_code) = self.process.try_exit_code().map_err(|error| {
            host_error(
                "MASCOT_HOST_PROCESS_STATUS_FAILED",
                &format!("failed to read renderer host status: {error}"),
            )
        })? {
            self.protocol.record_exit(Some(exit_code), now_ms);
        } else {
            self.protocol.check_timeout(now_ms);
        }
        Ok(self.protocol.status())
    }

    pub fn shutdown(&mut self) -> Result<(), MascotPluginHostError> {
        self.process.stop().map_err(|error| {
            host_error(
                "MASCOT_HOST_PROCESS_STOP_FAILED",
                &format!("renderer host process failed to stop: {error}"),
            )
        })?;
        self.protocol.shutdown();
        Ok(())
    }

    pub fn status(&self) -> MascotPluginHostStatus {
        self.protocol.status()
    }
}

pub struct MascotPluginHost {
    status: MascotPluginHostStatus,
    expected_nonce: Option<String>,
    start_deadline_at_ms: Option<u64>,
}

impl MascotPluginHost {
    pub fn new(plugin_id: &str, plugin_version: &str) -> Self {
        Self {
            status: MascotPluginHostStatus {
                plugin_id: plugin_id.to_string(),
                plugin_version: plugin_version.to_string(),
                state: MascotPluginHostState::Stopped,
                error_code: None,
                error_message: None,
                exit_code: None,
                next_restart_at_ms: None,
                crash_count: 0,
            },
            expected_nonce: None,
            start_deadline_at_ms: None,
        }
    }

    pub fn begin_start(&mut self, now_ms: u64, timeout_ms: u64) -> MascotHostStartRequest {
        let sequence = HOST_REQUEST_COUNTER.fetch_add(1, Ordering::Relaxed);
        let request_id = format!("host-request-{sequence}");
        let nonce = format!("{}-{now_ms}-{sequence}", self.status.plugin_id);
        let deadline_at_ms = now_ms.saturating_add(timeout_ms);
        self.status.state = MascotPluginHostState::Starting;
        self.status.error_code = None;
        self.status.error_message = None;
        self.status.exit_code = None;
        self.status.next_restart_at_ms = None;
        self.expected_nonce = Some(nonce.clone());
        self.start_deadline_at_ms = Some(deadline_at_ms);
        MascotHostStartRequest {
            protocol_version: MASCOT_HOST_PROTOCOL_VERSION.to_string(),
            request_id,
            plugin_id: self.status.plugin_id.clone(),
            plugin_version: self.status.plugin_version.clone(),
            nonce,
            deadline_at_ms,
        }
    }

    pub fn handle_message(
        &mut self,
        message: MascotHostMessage,
        now_ms: u64,
    ) -> Result<(), MascotPluginHostError> {
        if self.check_timeout(now_ms) {
            return Err(host_error(
                "MASCOT_HOST_START_TIMEOUT",
                "renderer host did not become ready before deadline",
            ));
        }
        match message {
            MascotHostMessage::Ready {
                protocol_version,
                plugin_id,
                plugin_version,
                nonce,
            } => {
                if self.status.state != MascotPluginHostState::Starting {
                    return self.fail(
                        "MASCOT_HOST_UNEXPECTED_MESSAGE",
                        "renderer host ready message arrived outside startup",
                    );
                }
                if protocol_version != MASCOT_HOST_PROTOCOL_VERSION {
                    return self.fail(
                        "MASCOT_HOST_PROTOCOL_INCOMPATIBLE",
                        "renderer host protocol version is incompatible",
                    );
                }
                if plugin_id != self.status.plugin_id
                    || plugin_version != self.status.plugin_version
                    || self.expected_nonce.as_deref() != Some(nonce.as_str())
                {
                    return self.fail(
                        "MASCOT_HOST_HANDSHAKE_INVALID",
                        "renderer host identity or nonce does not match request",
                    );
                }
                self.status.state = MascotPluginHostState::Running;
                self.status.crash_count = 0;
                self.expected_nonce = None;
                self.start_deadline_at_ms = None;
                Ok(())
            }
            MascotHostMessage::Diagnostic { code, message } => {
                self.status.state = MascotPluginHostState::Degraded;
                self.status.error_code = Some(code);
                self.status.error_message = Some(message);
                Ok(())
            }
        }
    }

    pub fn check_timeout(&mut self, now_ms: u64) -> bool {
        let timed_out = self.status.state == MascotPluginHostState::Starting
            && self
                .start_deadline_at_ms
                .is_some_and(|deadline| now_ms > deadline);
        if timed_out {
            self.status.state = MascotPluginHostState::Failed;
            self.status.error_code = Some("MASCOT_HOST_START_TIMEOUT".to_string());
            self.status.error_message =
                Some("renderer host did not become ready before deadline".to_string());
            self.expected_nonce = None;
            self.start_deadline_at_ms = None;
        }
        timed_out
    }

    pub fn record_exit(&mut self, exit_code: Option<i32>, now_ms: u64) {
        self.status.crash_count = self.status.crash_count.saturating_add(1);
        let exponent = self.status.crash_count.saturating_sub(1).min(5);
        let backoff_ms = 1_000_u64
            .saturating_mul(1_u64 << exponent)
            .min(MAX_RESTART_BACKOFF_MS);
        self.status.state = MascotPluginHostState::Degraded;
        self.status.error_code = Some("MASCOT_HOST_EXITED".to_string());
        self.status.error_message = Some("renderer host process exited".to_string());
        self.status.exit_code = exit_code;
        self.status.next_restart_at_ms = Some(now_ms.saturating_add(backoff_ms));
        self.expected_nonce = None;
        self.start_deadline_at_ms = None;
    }

    pub fn can_restart(&self, now_ms: u64) -> bool {
        self.status
            .next_restart_at_ms
            .is_some_and(|restart_at| now_ms >= restart_at)
    }

    pub fn shutdown(&mut self) {
        self.status.state = MascotPluginHostState::Stopped;
        self.status.error_code = None;
        self.status.error_message = None;
        self.status.exit_code = None;
        self.status.next_restart_at_ms = None;
        self.expected_nonce = None;
        self.start_deadline_at_ms = None;
    }

    pub fn status(&self) -> MascotPluginHostStatus {
        self.status.clone()
    }

    fn fail(&mut self, code: &str, message: &str) -> Result<(), MascotPluginHostError> {
        self.status.state = MascotPluginHostState::Failed;
        self.status.error_code = Some(code.to_string());
        self.status.error_message = Some(message.to_string());
        self.expected_nonce = None;
        self.start_deadline_at_ms = None;
        Err(host_error(code, message))
    }
}

fn host_error(code: &str, message: &str) -> MascotPluginHostError {
    MascotPluginHostError {
        code: code.to_string(),
        message: message.to_string(),
    }
}
