use cc_notice::app_services::desktop_notice_service::{
    desktop_notice_monitor_id, select_desktop_notice_monitor, DesktopNoticeMonitorDescriptor,
};
use cc_notice::core::desktop_notice::{DesktopNoticeInstance, DesktopNoticeWorkArea};

#[test]
fn edge_lightbar_monitor_target_migrates_and_round_trips() {
    let legacy: DesktopNoticeInstance = serde_json::from_str(
        r#"{
            "id":"edge-legacy","name":"旧边缘条","variant":"edge-lightbar",
            "enabled":true,"showOnStartup":false,"alwaysOnTop":true,
            "idleBehavior":"hidden","edgeLightbar":{
                "enabledEdges":["top"],"thicknessPx":12,"insetPx":0,"opacityPercent":100
            }
        }"#,
    )
    .expect("legacy edge lightbar should load");
    assert_eq!(
        None,
        legacy.edge_lightbar.as_ref().unwrap().target_monitor_id
    );

    let mut selected = legacy;
    selected.edge_lightbar.as_mut().unwrap().target_monitor_id =
        Some("secondary-display".to_string());
    let value = serde_json::to_value(&selected).expect("edge lightbar should serialize");
    assert_eq!(
        "secondary-display",
        value["edgeLightbar"]["targetMonitorId"]
    );
}

#[test]
fn monitor_id_prefers_name_and_has_deterministic_geometry_fallback() {
    assert_eq!(
        "Studio Display",
        desktop_notice_monitor_id(Some("Studio Display"), 0, 25, 2560, 1415, 2000)
    );
    assert_eq!(
        "monitor--1920-0-1920-1080-1000",
        desktop_notice_monitor_id(Some(""), -1920, 0, 1920, 1080, 1000)
    );
}

#[test]
fn selected_monitor_resolution_uses_target_or_primary_fallback() {
    let monitors = vec![
        DesktopNoticeMonitorDescriptor {
            id: "main".to_string(),
            primary: true,
            work_area: DesktopNoticeWorkArea {
                x: 0,
                y: 25,
                width: 2560,
                height: 1415,
            },
        },
        DesktopNoticeMonitorDescriptor {
            id: "secondary".to_string(),
            primary: false,
            work_area: DesktopNoticeWorkArea {
                x: -1920,
                y: 0,
                width: 1920,
                height: 1080,
            },
        },
    ];

    assert_eq!(
        "secondary",
        select_desktop_notice_monitor(Some("secondary"), &monitors)
            .unwrap()
            .id
    );
    assert_eq!(
        "main",
        select_desktop_notice_monitor(None, &monitors).unwrap().id
    );
    assert_eq!(
        "main",
        select_desktop_notice_monitor(Some("disconnected"), &monitors)
            .unwrap()
            .id
    );
    assert_eq!(
        -1920,
        select_desktop_notice_monitor(Some("secondary"), &monitors)
            .unwrap()
            .work_area
            .x
    );
}

#[test]
fn non_edge_variants_do_not_serialize_monitor_target() {
    let custom = DesktopNoticeInstance::new_custom_lightbar("custom", "自定义灯条");
    let mascot = DesktopNoticeInstance::new_mascot("mascot", "精灵");

    assert!(!serde_json::to_string(&custom)
        .unwrap()
        .contains("targetMonitorId"));
    assert!(!serde_json::to_string(&mascot)
        .unwrap()
        .contains("targetMonitorId"));
}
