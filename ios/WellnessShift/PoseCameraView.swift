import AVFoundation
import Foundation
import React
import UIKit
import Vision

// Form Coach: live camera + Apple Vision body-pose tracking, all on the phone.
// No frames are stored or sent anywhere; only joint positions go to JS (~15 times a second).

// MARK: - View Manager

@objc(PoseCameraViewManager)
class PoseCameraViewManager: RCTViewManager {
  override static func requiresMainQueueSetup() -> Bool { true }
  override func view() -> UIView! { PoseCameraUIView() }
}

// MARK: - View

@objc(PoseCameraView)
class PoseCameraUIView: UIView, AVCaptureVideoDataOutputSampleBufferDelegate {
  @objc var active: Bool = false { didSet { updateRunning() } }
  @objc var cameraPosition: NSString = "front" { didSet { if oldValue != cameraPosition { reconfigure() } } }
  @objc var onPose: RCTDirectEventBlock?
  @objc var onCameraError: RCTDirectEventBlock?

  private let session = AVCaptureSession()
  private let previewLayer = AVCaptureVideoPreviewLayer()
  private let output = AVCaptureVideoDataOutput()
  private let sessionQueue = DispatchQueue(label: "formcoach.session")
  private let videoQueue = DispatchQueue(label: "formcoach.video", qos: .userInitiated)
  private let request = VNDetectHumanBodyPoseRequest()
  private var configured = false
  private var lastFrame: CFTimeInterval = 0
  private var mirrored = true
  private var viewSize: CGSize = .zero

  private static let minInterval: CFTimeInterval = 1.0 / 15.0

  private static let jointNames: [(VNHumanBodyPoseObservation.JointName, String)] = [
    (.nose, "nose"), (.leftEye, "leftEye"), (.rightEye, "rightEye"),
    (.leftEar, "leftEar"), (.rightEar, "rightEar"), (.neck, "neck"),
    (.leftShoulder, "leftShoulder"), (.rightShoulder, "rightShoulder"),
    (.leftElbow, "leftElbow"), (.rightElbow, "rightElbow"),
    (.leftWrist, "leftWrist"), (.rightWrist, "rightWrist"),
    (.root, "root"), (.leftHip, "leftHip"), (.rightHip, "rightHip"),
    (.leftKnee, "leftKnee"), (.rightKnee, "rightKnee"),
    (.leftAnkle, "leftAnkle"), (.rightAnkle, "rightAnkle"),
  ]

  override init(frame: CGRect) {
    super.init(frame: frame)
    backgroundColor = .black
    previewLayer.session = session
    previewLayer.videoGravity = .resizeAspectFill
    layer.addSublayer(previewLayer)
  }

  required init?(coder: NSCoder) { fatalError("init(coder:) has not been implemented") }

  override func layoutSubviews() {
    super.layoutSubviews()
    previewLayer.frame = bounds
    viewSize = bounds.size
  }

  override func removeFromSuperview() {
    sessionQueue.async { [session] in if session.isRunning { session.stopRunning() } }
    super.removeFromSuperview()
  }

  // MARK: Session

  private func updateRunning() {
    if active {
      AVCaptureDevice.requestAccess(for: .video) { [weak self] granted in
        guard let self = self else { return }
        if !granted {
          DispatchQueue.main.async { self.onCameraError?(["code": "denied", "message": "Camera access is off for Wellness Shift."]) }
          return
        }
        self.sessionQueue.async {
          if !self.configured { self.configure() }
          if !self.session.isRunning { self.session.startRunning() }
        }
      }
    } else {
      sessionQueue.async { [session] in if session.isRunning { session.stopRunning() } }
    }
  }

  private func reconfigure() {
    sessionQueue.async {
      guard self.configured else { return }
      self.configure()
    }
  }

  /// Runs on sessionQueue.
  private func configure() {
    session.beginConfiguration()
    defer { session.commitConfiguration() }
    session.sessionPreset = .high
    session.inputs.forEach { session.removeInput($0) }

    let position: AVCaptureDevice.Position = (cameraPosition as String) == "back" ? .back : .front
    guard
      let device = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: position),
      let input = try? AVCaptureDeviceInput(device: device),
      session.canAddInput(input)
    else {
      DispatchQueue.main.async { self.onCameraError?(["code": "unavailable", "message": "The camera isn't available."]) }
      return
    }
    session.addInput(input)

    if !session.outputs.contains(output) {
      output.alwaysDiscardsLateVideoFrames = true
      output.videoSettings = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarFullRange]
      output.setSampleBufferDelegate(self, queue: videoQueue)
      if session.canAddOutput(output) { session.addOutput(output) }
    }

    mirrored = position == .front
    // Portrait, upright frames (mirrored for the selfie camera) so Vision sees what the person sees.
    if let conn = output.connection(with: .video) {
      if conn.isVideoRotationAngleSupported(90) { conn.videoRotationAngle = 90 }
      if conn.isVideoMirroringSupported {
        conn.automaticallyAdjustsVideoMirroring = false
        conn.isVideoMirrored = mirrored
      }
    }
    if let pconn = previewLayer.connection {
      if pconn.isVideoRotationAngleSupported(90) { pconn.videoRotationAngle = 90 }
      if pconn.isVideoMirroringSupported {
        pconn.automaticallyAdjustsVideoMirroring = false
        pconn.isVideoMirrored = mirrored
      }
    }
    configured = true
  }

  // MARK: Frames

  func captureOutput(_ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer, from connection: AVCaptureConnection) {
    let now = CACurrentMediaTime()
    if now - lastFrame < PoseCameraUIView.minInterval { return }
    lastFrame = now
    guard let pixelBuffer = CMSampleBufferGetImageBuffer(sampleBuffer) else { return }
    let imgW = CGFloat(CVPixelBufferGetWidth(pixelBuffer))
    let imgH = CGFloat(CVPixelBufferGetHeight(pixelBuffer))

    let handler = VNImageRequestHandler(cvPixelBuffer: pixelBuffer, orientation: .up, options: [:])
    do { try handler.perform([request]) } catch { return }

    var joints: [String: [String: Double]] = [:]
    if let obs = (request.results)?.max(by: { $0.confidence < $1.confidence }),
       let points = try? obs.recognizedPoints(.all) {
      let size = viewSize
      // aspect-fill mapping from image to view
      let scale = max(size.width / imgW, size.height / imgH)
      let drawnW = imgW * scale, drawnH = imgH * scale
      let offX = (size.width - drawnW) / 2, offY = (size.height - drawnH) / 2
      for (vn, name) in PoseCameraUIView.jointNames {
        guard let p = points[vn], p.confidence > 0.1 else { continue }
        // Vision: origin bottom-left. In a mirrored picture Vision's "left" is the person's right.
        let outName = mirrored ? PoseCameraUIView.swapSide(name) : name
        let ix = p.location.x * imgW
        let iy = (1 - p.location.y) * imgH
        joints[outName] = [
          "x": Double(ix * scale + offX),
          "y": Double(iy * scale + offY),
          "c": Double(p.confidence),
        ]
      }
    }
    let payload: [String: Any] = [
      "joints": joints,
      "t": now * 1000,
      "mirrored": mirrored,
      "width": Double(viewSize.width),
      "height": Double(viewSize.height),
    ]
    DispatchQueue.main.async { [weak self] in self?.onPose?(payload) }
  }

  private static func swapSide(_ name: String) -> String {
    if name.hasPrefix("left") { return "right" + name.dropFirst(4) }
    if name.hasPrefix("right") { return "left" + name.dropFirst(5) }
    return name
  }
}

// MARK: - Spoken cues

@objc(FormCoachSpeech)
class FormCoachSpeech: NSObject, AVSpeechSynthesizerDelegate {
  private let synth = AVSpeechSynthesizer()

  override init() {
    super.init()
    synth.delegate = self
  }

  @objc static func requiresMainQueueSetup() -> Bool { false }

  @objc func speak(_ text: NSString) {
    DispatchQueue.main.async {
      let audio = AVAudioSession.sharedInstance()
      try? audio.setCategory(.playback, mode: .voicePrompt, options: [.duckOthers, .mixWithOthers])
      try? audio.setActive(true)
      if self.synth.isSpeaking { self.synth.stopSpeaking(at: .word) }
      let u = AVSpeechUtterance(string: text as String)
      u.voice = AVSpeechSynthesisVoice(language: "en-GB")
      u.rate = 0.52
      self.synth.speak(u)
    }
  }

  @objc func stop() {
    DispatchQueue.main.async { self.synth.stopSpeaking(at: .immediate) }
  }

  func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
    if !synthesizer.isSpeaking {
      try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }
  }
}
