#import <React/RCTViewManager.h>
#import <React/RCTBridgeModule.h>

@interface RCT_EXTERN_MODULE(PoseCameraViewManager, RCTViewManager)

RCT_EXPORT_VIEW_PROPERTY(active, BOOL)
RCT_EXPORT_VIEW_PROPERTY(cameraPosition, NSString)
RCT_EXPORT_VIEW_PROPERTY(onPose, RCTDirectEventBlock)
RCT_EXPORT_VIEW_PROPERTY(onCameraError, RCTDirectEventBlock)

@end

@interface RCT_EXTERN_MODULE(FormCoachSpeech, NSObject)

RCT_EXTERN_METHOD(speak:(NSString *)text)
RCT_EXTERN_METHOD(stop)

@end
