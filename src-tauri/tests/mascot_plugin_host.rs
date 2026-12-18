use cc_notice::app_services::mascot_plugin_host::{
    ManagedMascotPluginHost, MascotHostMessage, MascotHostStartRequest, MascotPluginHost,
    MascotPluginHostState, RendererHostProcess, MASCOT_HOST_PROTOCOL_VERSION,
};

#[test]
fn accepts_matching_ready_handshake() {
    let mut host = MascotPluginHost::new("cc-notice.renderer", "1.0.0");
    let request = host.begin_start(1_000, 5_000);

    assert_eq!(MASCOT_HOST_PROTOCOL_VERSION, request.protocol_version);
    assert_eq!(MascotPluginHostState::Starting, host.status().state);

    host.handle_message(
        MascotHostMessage::Ready {
            protocol_version: MASCOT_HOST_PROTOCOL_VERSION.to_string(),
            plugin_id: "cc-notice.renderer".to_string(),
            plugin_version: "1.0.0".to_string(),
            nonce: request.nonce,
        },
        1_100,
    )
    .expect("matching handshake should succeed");

    assert_eq!(MascotPluginHostState::Running, host.status().state);
}

#[test]
fn rejects_incompatible_protocol_and_nonce() {
    let mut host = MascotPluginHost::new("cc-notice.renderer", "1.0.0");
    let request = host.begin_start(1_000, 5_000);

    let error = host
        .handle_message(
            MascotHostMessage::Ready {
                protocol_version: "mascot-host/v99".to_string(),
                plugin_id: "cc-notice.renderer".to_string(),
                plugin_version: "1.0.0".to_string(),
                nonce: request.nonce,
            },
            1_100,
        )
        .expect_err("protocol mismatch should fail");

    assert_eq!("MASCOT_HOST_PROTOCOL_INCOMPATIBLE", error.code);
    assert_eq!(MascotPluginHostState::Failed, host.status().state);
}

#[test]
fn marks_start_timeout_without_affecting_main_process() {
    let mut host = MascotPluginHost::new("cc-notice.renderer", "1.0.0");
    host.begin_start(1_000, 500);

    assert!(host.check_timeout(1_501));
    assert_eq!(MascotPluginHostState::Failed, host.status().state);
    assert_eq!(
        Some("MASCOT_HOST_START_TIMEOUT"),
        host.status().error_code.as_deref()
    );
}

#[test]
fn records_crash_and_applies_bounded_restart_backoff() {
    let mut host = MascotPluginHost::new("cc-notice.renderer", "1.0.0");
    let request = host.begin_start(1_000, 5_000);
    host.handle_message(
        MascotHostMessage::Ready {
            protocol_version: MASCOT_HOST_PROTOCOL_VERSION.to_string(),
            plugin_id: "cc-notice.renderer".to_string(),
            plugin_version: "1.0.0".to_string(),
            nonce: request.nonce,
        },
        1_100,
    )
    .unwrap();

    host.record_exit(Some(23), 2_000);

    assert_eq!(MascotPluginHostState::Degraded, host.status().state);
    assert!(!host.can_restart(2_999));
    assert!(host.can_restart(3_000));
    assert_eq!(Some(3_000), host.status().next_restart_at_ms);
}

#[test]
fn managed_host_isolates_process_start_and_stop_errors() {
    let process = FakeProcess {
        start_error: Some("spawn denied".to_string()),
        stop_error: None,
        started: false,
    };
    let mut managed = ManagedMascotPluginHost::new(
        MascotPluginHost::new("cc-notice.renderer", "1.0.0"),
        process,
    );

    let error = managed
        .start(1_000, 5_000)
        .expect_err("process start error should be isolated");
    assert_eq!("MASCOT_HOST_PROCESS_START_FAILED", error.code);
    assert_eq!(MascotPluginHostState::Failed, managed.status().state);

    managed
        .shutdown()
        .expect("stopping inactive process should succeed");
    assert_eq!(MascotPluginHostState::Stopped, managed.status().state);
}

#[test]
fn shutdown_cancels_restart_and_stops_host() {
    let mut host = MascotPluginHost::new("cc-notice.renderer", "1.0.0");
    host.begin_start(1_000, 5_000);
    host.record_exit(None, 1_100);

    host.shutdown();

    assert_eq!(MascotPluginHostState::Stopped, host.status().state);
    assert_eq!(None, host.status().next_restart_at_ms);
}

struct FakeProcess {
    start_error: Option<String>,
    stop_error: Option<String>,
    started: bool,
}

impl RendererHostProcess for FakeProcess {
    fn start(&mut self, _request: &MascotHostStartRequest) -> Result<(), String> {
        if let Some(error) = self.start_error.take() {
            return Err(error);
        }
        self.started = true;
        Ok(())
    }

    fn stop(&mut self) -> Result<(), String> {
        if let Some(error) = self.stop_error.take() {
            return Err(error);
        }
        self.started = false;
        Ok(())
    }

    fn try_exit_code(&mut self) -> Result<Option<i32>, String> {
        Ok(None)
    }
}
