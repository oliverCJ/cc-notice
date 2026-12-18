use cc_notice::app_services::inbound_event_service::{
    InboundEventService, SubmitRelayEventRequest,
};
use cc_notice::app_services::mascot_event_service::MascotEventService;
use cc_notice::app_services::relay_event_pipeline_service::RelayEventPipelineService;
use cc_notice::core::profiles::NoticeProfile;
use std::sync::{Arc, Mutex};

#[test]
fn configured_hook_reaches_pet_without_hardware_rules() {
    let mut profile = NoticeProfile::daily_coding();
    let reaction =
        serde_json::json!({"action":"call","expression":"curious","bubbleText":"需要确认"});
    let rule = serde_json::json!({"id":"pet","internalEvent":profile.ai_event_mappings[0].internal_event,"enabled":true,"priority":5,"output":{"type":"desktop-pet","durationMs":2500,"petReaction":reaction}});
    profile.hardware_rules = vec![serde_json::from_value(rule).unwrap()];
    let profile: NoticeProfile =
        serde_json::from_value(serde_json::to_value(profile).unwrap()).unwrap();
    let now = "2026-12-16T14:12:00Z";
    let request = SubmitRelayEventRequest {
        source: profile.ai_event_mappings[0].source.clone(),
        event: profile.ai_event_mappings[0].event.clone(),
        payload: "".into(),
        raw_payload: None,
        occurred_at: now.into(),
    };
    let mut disabled = profile.clone();
    disabled.hardware_rules[0].enabled = false;
    assert!(InboundEventService::with_profile(disabled)
        .submit_relay_event(request.clone())
        .is_err());
    let mut inbound = InboundEventService::with_profile(profile);
    let result = inbound.submit_relay_event(request.clone()).unwrap();
    assert_eq!(result.outputs.len(), 1);
    let service = Arc::new(Mutex::new(MascotEventService::default()));
    RelayEventPipelineService::publish_mascot_intent(&service, &request, &result, now);
    assert_eq!(
        service.lock().unwrap().current().unwrap().duration_ms,
        Some(2500)
    );
    let bubble = service.lock().unwrap().current().unwrap().bubble.unwrap();
    assert_eq!(bubble.text, "需要确认");
    assert_eq!(bubble.duration_ms, Some(2500));
    assert_eq!(
        serde_json::to_value(service.lock().unwrap().current().unwrap()).unwrap()["petReaction"],
        reaction
    );
}
