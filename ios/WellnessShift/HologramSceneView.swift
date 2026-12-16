import Foundation
import SceneKit
import UIKit
import React

// MARK: - View Manager

@objc(HologramSceneViewManager)
class HologramSceneViewManager: RCTViewManager {
  override static func requiresMainQueueSetup() -> Bool { true }

  override func view() -> UIView! {
    HologramSceneUIView()
  }
}

// MARK: - Native UIView (SceneKit — matches native iOS hologram tutors)

@objc(HologramSceneView)
class HologramSceneUIView: UIView {
  @objc var modelFile: NSString = "" { didSet { reloadIfReady() } }
  @objc var preset: NSString = "brain" { didSet { reloadIfReady() } }
  @objc var autoRotate: Bool = false { didSet { updateAutoRotate() } }

  private let sceneView = SCNView()
  private var modelContainer: SCNNode?
  private var currentPreset: HologramLoader.Preset?
  private let loadingOverlay = UIView()
  private let loadingSpinner = UIActivityIndicatorView(style: .large)
  private let loadingLabel = UILabel()
  private var isConfigured = false
  private var loadGeneration = 0
  private var odrRequest: NSBundleResourceRequest?

  override init(frame: CGRect) {
    super.init(frame: frame)
    backgroundColor = .black
    sceneView.frame = bounds
    sceneView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    sceneView.backgroundColor = .black
    sceneView.allowsCameraControl = true
    sceneView.autoenablesDefaultLighting = true
    sceneView.isPlaying = true
    sceneView.antialiasingMode = .multisampling4X
    sceneView.preferredFramesPerSecond = 60
    sceneView.cameraControlConfiguration.allowsTranslation = false
    sceneView.cameraControlConfiguration.autoSwitchToFreeCamera = false
    addSubview(sceneView)

    loadingOverlay.backgroundColor = UIColor.black.withAlphaComponent(0.72)
    loadingOverlay.isHidden = true
    loadingOverlay.translatesAutoresizingMaskIntoConstraints = false
    addSubview(loadingOverlay)

    loadingSpinner.color = .white
    loadingSpinner.translatesAutoresizingMaskIntoConstraints = false
    loadingOverlay.addSubview(loadingSpinner)

    loadingLabel.text = "Downloading 3D model…"
    loadingLabel.textColor = UIColor.white.withAlphaComponent(0.85)
    loadingLabel.font = UIFont(name: "Figtree-Medium", size: 13) ?? .systemFont(ofSize: 13, weight: .medium)
    loadingLabel.textAlignment = .center
    loadingLabel.translatesAutoresizingMaskIntoConstraints = false
    loadingOverlay.addSubview(loadingLabel)

    NSLayoutConstraint.activate([
      loadingOverlay.leadingAnchor.constraint(equalTo: leadingAnchor),
      loadingOverlay.trailingAnchor.constraint(equalTo: trailingAnchor),
      loadingOverlay.topAnchor.constraint(equalTo: topAnchor),
      loadingOverlay.bottomAnchor.constraint(equalTo: bottomAnchor),
      loadingSpinner.centerXAnchor.constraint(equalTo: loadingOverlay.centerXAnchor),
      loadingSpinner.centerYAnchor.constraint(equalTo: loadingOverlay.centerYAnchor, constant: -12),
      loadingLabel.topAnchor.constraint(equalTo: loadingSpinner.bottomAnchor, constant: 12),
      loadingLabel.leadingAnchor.constraint(equalTo: loadingOverlay.leadingAnchor, constant: 16),
      loadingLabel.trailingAnchor.constraint(equalTo: loadingOverlay.trailingAnchor, constant: -16),
    ])
  }

  required init?(coder: NSCoder) { fatalError("init(coder:) has not been implemented") }

  deinit {
    odrRequest?.endAccessingResources()
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    sceneView.frame = bounds
    if !isConfigured, modelFile.length > 0 {
      reloadIfReady()
    }
  }

  private func setLoading(_ loading: Bool, message: String = "Downloading 3D model…") {
    loadingLabel.text = message
    loadingOverlay.isHidden = !loading
    if loading {
      loadingSpinner.startAnimating()
    } else {
      loadingSpinner.stopAnimating()
    }
  }

  private func reloadIfReady() {
    guard modelFile.length > 0, bounds.width > 0, bounds.height > 0 else { return }
    isConfigured = true
    loadGeneration += 1
    let generation = loadGeneration
    let fileName = modelFile as String
    let presetValue = HologramLoader.Preset(rawValue: preset as String) ?? .brain

    // Prefer already-resident assets (core bundle or previously fetched ODR).
    if let url = HologramLoader.bundleURL(for: fileName) {
      presentScene(url: url, fileName: fileName, preset: presetValue)
      return
    }

    guard HologramLoader.requiresOnDemandDownload(fileName) else {
      print("❌ HologramSceneView: missing \(fileName).usdz in bundle")
      HologramLoader.showPlaceholder(in: sceneView)
      return
    }

    setLoading(true)
    let request = NSBundleResourceRequest(tags: [HologramLoader.onDemandTag])
    request.loadingPriority = NSBundleResourceRequestLoadingPriorityUrgent
    odrRequest?.endAccessingResources()
    odrRequest = request

    request.beginAccessingResources { [weak self] error in
      DispatchQueue.main.async {
        guard let self, self.loadGeneration == generation else { return }
        self.setLoading(false)
        if let error {
          print("❌ HologramSceneView: ODR download failed for \(fileName): \(error)")
          self.loadingLabel.text = "Couldn’t download model"
          HologramLoader.showPlaceholder(in: self.sceneView)
          return
        }
        guard let url = HologramLoader.bundleURL(for: fileName) else {
          print("❌ HologramSceneView: ODR finished but \(fileName).usdz still missing")
          HologramLoader.showPlaceholder(in: self.sceneView)
          return
        }
        self.presentScene(url: url, fileName: fileName, preset: presetValue)
      }
    }
  }

  private func presentScene(url: URL, fileName: String, preset: HologramLoader.Preset) {
    do {
      let scene = try SCNScene(url: url, options: [
        .checkConsistency: true,
      ])
      sceneView.scene = scene
      currentPreset = preset
      modelContainer = HologramLoader.apply(preset: preset, to: scene, sceneView: sceneView)
      updateAutoRotate()
      print("✅ HologramSceneView: loaded \(fileName).usdz (\(preset.rawValue))")
    } catch {
      print("❌ HologramSceneView: failed to load \(fileName): \(error)")
      HologramLoader.showPlaceholder(in: sceneView)
    }
  }

  private func updateAutoRotate() {
    guard let node = modelContainer else { return }
    node.removeAction(forKey: "idleSpin")
    // The brain always turns, clockwise seen from above (negative turn about the vertical axis).
    let isBrain = currentPreset == .brain
    guard autoRotate || isBrain else { return }
    let turn: CGFloat = isBrain ? -.pi * 2 : .pi * 2
    let spin = SCNAction.repeatForever(SCNAction.rotateBy(x: 0, y: turn, z: 0, duration: isBrain ? 24 : 40))
    node.runAction(spin, forKey: "idleSpin")
  }
}

// MARK: - Loader (mirrors native Hologram*3DView / BeatingHeart3DView)

enum HologramLoader {
  /// On-Demand Resource tag for the anatomy models (about 70 MB). They are not part of the
  /// App Store download: the App Store serves them the first time a model is opened.
  /// Local / Xcode installs embed the packs next to the app (OnDemandResources/), which
  /// bundleURL also finds.
  static let onDemandTag = "holograms_large"

  /// Every model tagged holograms_large in the Xcode project (Resources build phase).
  static let onDemandModels: Set<String> = [
    "Beating-heart",
    "Brain_hologram",
    "Ecorche_-_Anatomy_study",
    "Free_Pack_-_Human_Skeleton",
    "Male_Full_Body_Ecorche",
    "Realistic_Human_Stomach",
    "Struktur_Paru-Paru_Manusia_3D_Model",
    "adult_heart_and_bronchial_airways",
    "adult_heart_and_lungs",
  ]

  enum Preset: String {
    case brain
    case lung
    case stomach
    case anatomy
    case skeleton
    case ecorche
    case beatingHeart
    case heartLungs
    case heartBronchial
  }

  static func requiresOnDemandDownload(_ fileName: String) -> Bool {
    onDemandModels.contains(fileName)
  }

  static func bundleURL(for fileName: String) -> URL? {
    let candidates = [
      Bundle.main.url(forResource: fileName, withExtension: "usdz", subdirectory: "Models"),
      Bundle.main.url(forResource: fileName, withExtension: "usdz"),
    ].compactMap { $0 }
    if let hit = candidates.first { return hit }

    // Debug / local ODR: asset packs live next to the .app under OnDemandResources/
    if let resourceURL = Bundle.main.resourceURL {
      // Packs sit inside the .app when EMBED_ASSET_PACKS_IN_PRODUCT_BUNDLE=YES (local phone /
      // simulator builds), or next to it for some Xcode installs.
      for odrRoot in [
        resourceURL.appendingPathComponent("OnDemandResources", isDirectory: true),
        resourceURL.deletingLastPathComponent().appendingPathComponent("OnDemandResources", isDirectory: true),
      ] {
      if let enumerator = FileManager.default.enumerator(
        at: odrRoot,
        includingPropertiesForKeys: nil,
        options: [.skipsHiddenFiles]
      ) {
        let target = "\(fileName).usdz"
        for case let fileURL as URL in enumerator where fileURL.lastPathComponent == target {
          return fileURL
        }
      }
      }
    }
    return nil
  }

  @discardableResult
  static func apply(preset: Preset, to scene: SCNScene, sceneView: SCNView) -> SCNNode {
    let root = scene.rootNode
    playEmbeddedAnimations(on: root)
    sceneView.isPlaying = true
    sceneView.autoenablesDefaultLighting = false

    if preset == .beatingHeart {
      applyBeatingHeart(to: scene, sceneView: sceneView)
      return root
    }

    var targetSize: Float = 2.2
    var fieldOfView: CGFloat = 55
    var fill: Float = 1.35
    var accent: UIColor = .cyan
    var accentIntensity: CGFloat = 900
    let naturalColor = (preset == .anatomy || preset == .ecorche)

    switch preset {
    case .brain:
      targetSize = 2.2
      fieldOfView = 50
      fill = 1.28
    case .anatomy:
      targetSize = 2.2
      fieldOfView = 50
      fill = 1.28
      // Warm key light — avoid peach wash that turns muscle into salmon
      accent = UIColor(red: 1.0, green: 0.92, blue: 0.88, alpha: 1)
      accentIntensity = 320
    case .lung:
      targetSize = 2.25
      fill = 1.3
    case .stomach:
      targetSize = 2.1
      fieldOfView = 48
      fill = 1.22
    case .skeleton:
      targetSize = 2.35
      fill = 1.32
    case .ecorche:
      targetSize = 2.35
      fill = 1.32
      accent = UIColor(red: 1.0, green: 0.92, blue: 0.88, alpha: 1)
      accentIntensity = 320
    case .heartLungs:
      targetSize = 3.2
      fieldOfView = 52
      fill = 1.55
      accent = .white
    case .heartBronchial:
      targetSize = 3.0
      fieldOfView = 50
      fill = 1.4
      accent = .white
    case .beatingHeart:
      break
    }

    let (_, rawDimension) = modelBounds(for: root)
    let maxDimension = max(rawDimension, 0.001)
    let appliedScale = min(max(targetSize / maxDimension, 0.01), 80)

    let container = centerModel(in: scene, scale: appliedScale)
    if naturalColor {
      applyNaturalAnatomyMaterials(on: container, splitSkeleton: preset == .anatomy)
    }
    if naturalColor {
      // Studio-style reflections (bright overhead softbox, dark floor) give muscle real
      // highlights and falloff; a flat grey environment made everything look painted.
      scene.lightingEnvironment.contents = studioEnvironmentImage()
      scene.lightingEnvironment.intensity = 1.1
      sceneView.antialiasingMode = .multisampling4X
    } else {
      scene.lightingEnvironment.contents = UIColor(white: 0.55, alpha: 1)
      scene.lightingEnvironment.intensity = 0.85
    }
    addLights(to: scene.rootNode, accent: accent, accentIntensity: accentIntensity, naturalColor: naturalColor)

    let (_, framed) = modelBounds(for: root)
    let visible = max(framed, 0.5)
    let fov = Float(fieldOfView) * .pi / 180
    let cameraDistance = max((visible / 2) / tan(fov / 2) * fill, 1.2)

    setupCamera(on: sceneView, in: scene, distance: cameraDistance, fieldOfView: fieldOfView, hdr: naturalColor)

    DispatchQueue.main.asyncAfter(deadline: .now() + 0.15) {
      guard let cameraNode = sceneView.pointOfView else { return }
      let (_, lateSize) = modelBounds(for: root)
      let vis = max(lateSize, 0.5)
      let dist = max((vis / 2) / tan(fov / 2) * fill, 1.2)
      cameraNode.position = SCNVector3(0, 0, dist)
      cameraNode.look(at: SCNVector3(0, 0, 0))
      sceneView.defaultCameraController.target = SCNVector3(0, 0, 0)
    }
    return container
  }

  /// Skinned/morph USDZ — keep the hierarchy intact, but scale/center the top-level
  /// content so the embedded AR camera cannot leave us inside the mesh.
  private static func applyBeatingHeart(to scene: SCNScene, sceneView: SCNView) {
    // Skinned + animated USDZ: never move, re-pivot or rescale its nodes (that detaches the
    // mesh from its bones and leaves an empty view). Leave the model as authored and frame
    // the camera on its real bounds instead.
    let root = scene.rootNode
    disableEmbeddedCameras(in: root)
    playEmbeddedAnimations(on: root)
    sceneView.isPlaying = true
    sceneView.autoenablesDefaultLighting = true
    sceneView.cameraControlConfiguration.autoSwitchToFreeCamera = false
    sceneView.cameraControlConfiguration.allowsTranslation = false

    let (mn, mx) = root.boundingBox
    let center = SCNVector3((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, (mn.z + mx.z) / 2)
    let size = max(Float(0.001), max(mx.x - mn.x, max(mx.y - mn.y, mx.z - mn.z)))
    let fieldOfView: CGFloat = 52
    let fov = Float(fieldOfView) * .pi / 180
    // A little room around it so the beat never clips the edges.
    let distance = (size / 2) / tan(fov / 2) * 1.3

    let cameraNode = SCNNode()
    cameraNode.name = "WellnessShiftFramingCamera"
    let camera = SCNCamera()
    camera.fieldOfView = fieldOfView
    camera.zNear = Double(size) * 0.01
    camera.zFar = Double(size) * 30
    camera.automaticallyAdjustsZRange = false
    cameraNode.camera = camera
    cameraNode.position = SCNVector3(center.x, center.y, center.z + distance)
    cameraNode.look(at: center)
    root.addChildNode(cameraNode)
    sceneView.pointOfView = cameraNode
    sceneView.defaultCameraController.pointOfView = cameraNode
    sceneView.defaultCameraController.target = center

    let ambient = SCNNode()
    ambient.light = SCNLight()
    ambient.light?.type = .ambient
    ambient.light?.intensity = 600
    root.addChildNode(ambient)
    let key = SCNNode()
    key.light = SCNLight()
    key.light?.type = .directional
    key.light?.intensity = 1200
    key.position = SCNVector3(center.x, center.y + distance, center.z + distance)
    key.look(at: center)
    root.addChildNode(key)
  }

  private static func disableEmbeddedCameras(in root: SCNNode) {
    root.enumerateHierarchy { node, _ in
      guard node.camera != nil, node.name != "WellnessShiftFramingCamera" else { return }
      node.isHidden = true
      node.camera = nil
    }
  }

  /// Move the visible mesh to the origin and scale it to a known size. Does not reparent.
  private static func normalizeContent(in root: SCNNode, targetSize: Float) {
    let (center, dim) = modelBounds(for: root)
    guard dim > 1e-5 else { return }
    let scale = min(max(targetSize / dim, 0.02), 25)
    let offset = sqrt(center.x * center.x + center.y * center.y + center.z * center.z)
    if abs(scale - 1) < 0.12 && offset < 0.08 { return }
    let content = root.childNodes.filter {
      $0.name != "WellnessShiftFramingCamera" && $0.camera == nil && $0.light == nil
    }
    for node in content {
      let local = node.convertPosition(center, from: root)
      node.pivot = SCNMatrix4Mult(node.pivot, SCNMatrix4MakeTranslation(local.x, local.y, local.z))
      node.position = SCNVector3Zero
      node.scale = SCNVector3(node.scale.x * scale, node.scale.y * scale, node.scale.z * scale)
    }
  }

  private static func frameCameraOnOrigin(
    in scene: SCNScene,
    sceneView: SCNView,
    fieldOfView: CGFloat,
    fill: Float,
    minDistance: Float = 1.7
  ) {
    let root = scene.rootNode
    // Aim at the heart's real centre (an animated mesh can sit off the origin), so it's dead centre.
    let (center, maxDimension) = modelBounds(for: root)
    let visible = max(maxDimension, 0.8)
    let fov = Float(fieldOfView) * .pi / 180
    let distance = max((visible / 2) / tan(fov / 2) * fill, minDistance)

    let cameraNode: SCNNode
    if let existing = root.childNode(withName: "WellnessShiftFramingCamera", recursively: false),
       existing.camera != nil {
      cameraNode = existing
    } else {
      cameraNode = SCNNode()
      cameraNode.name = "WellnessShiftFramingCamera"
      cameraNode.camera = SCNCamera()
      root.addChildNode(cameraNode)
    }
    cameraNode.isHidden = false
    cameraNode.camera?.fieldOfView = fieldOfView
    cameraNode.camera?.zNear = 0.05
    cameraNode.camera?.zFar = 120
    cameraNode.camera?.automaticallyAdjustsZRange = false
    cameraNode.position = SCNVector3(center.x, center.y, center.z + distance)
    cameraNode.eulerAngles = SCNVector3Zero
    cameraNode.look(at: center)
    sceneView.pointOfView = cameraNode
    sceneView.defaultCameraController.pointOfView = cameraNode
    sceneView.defaultCameraController.target = center
  }

  private static func revealMaterials(on root: SCNNode) {
    root.enumerateHierarchy { node, _ in
      node.isHidden = false
      node.opacity = 1
      guard let geometry = node.geometry else { return }
      for material in geometry.materials {
        material.isDoubleSided = true
        if material.diffuse.contents == nil {
          material.diffuse.contents = UIColor.systemPink
        }
        // Specular-gloss USDZs often shade black in SceneKit without IBL.
        if material.emission.contents == nil {
          material.emission.contents = material.diffuse.contents
          material.emission.intensity = 0.45
        }
      }
    }
  }

  private static func playEmbeddedAnimations(on root: SCNNode) {
    root.enumerateHierarchy { node, _ in
      for key in node.animationKeys {
        node.animationPlayer(forKey: key)?.play()
      }
    }
  }

  private static func modelBounds(for root: SCNNode) -> (center: SCNVector3, maxDimension: Float) {
    var minVec = SCNVector3(
      x: Float.greatestFiniteMagnitude,
      y: Float.greatestFiniteMagnitude,
      z: Float.greatestFiniteMagnitude
    )
    var maxVec = SCNVector3(
      x: -Float.greatestFiniteMagnitude,
      y: -Float.greatestFiniteMagnitude,
      z: -Float.greatestFiniteMagnitude
    )
    var hasGeometry = false

    root.enumerateHierarchy { node, _ in
      if node.camera != nil || node.light != nil || node.name == "WellnessShiftFramingCamera" {
        return
      }
      guard node.geometry != nil else { return }
      hasGeometry = true
      let boundingBox = node.presentation.boundingBox
      let corners: [SCNVector3] = [
        SCNVector3(boundingBox.min.x, boundingBox.min.y, boundingBox.min.z),
        SCNVector3(boundingBox.min.x, boundingBox.min.y, boundingBox.max.z),
        SCNVector3(boundingBox.min.x, boundingBox.max.y, boundingBox.min.z),
        SCNVector3(boundingBox.min.x, boundingBox.max.y, boundingBox.max.z),
        SCNVector3(boundingBox.max.x, boundingBox.min.y, boundingBox.min.z),
        SCNVector3(boundingBox.max.x, boundingBox.min.y, boundingBox.max.z),
        SCNVector3(boundingBox.max.x, boundingBox.max.y, boundingBox.min.z),
        SCNVector3(boundingBox.max.x, boundingBox.max.y, boundingBox.max.z),
      ]
      for corner in corners {
        let localCorner = node.convertPosition(corner, to: root)
        minVec.x = min(minVec.x, localCorner.x)
        minVec.y = min(minVec.y, localCorner.y)
        minVec.z = min(minVec.z, localCorner.z)
        maxVec.x = max(maxVec.x, localCorner.x)
        maxVec.y = max(maxVec.y, localCorner.y)
        maxVec.z = max(maxVec.z, localCorner.z)
      }
    }

    if !hasGeometry {
      let bbox = root.boundingBox
      minVec = bbox.min
      maxVec = bbox.max
    }

    let modelSize = SCNVector3(
      maxVec.x - minVec.x,
      maxVec.y - minVec.y,
      maxVec.z - minVec.z
    )
    let center = SCNVector3(
      (minVec.x + maxVec.x) / 2,
      (minVec.y + maxVec.y) / 2,
      (minVec.z + maxVec.z) / 2
    )
    var maxDimension = max(modelSize.x, max(modelSize.y, modelSize.z))
    if maxDimension < 1e-4 {
      let sphere = root.boundingSphere
      if sphere.radius > 1e-4 {
        return (sphere.center, sphere.radius * 2)
      }
    }
    return (center, maxDimension)
  }

  @discardableResult
  private static func centerModel(in scene: SCNScene, scale: Float) -> SCNNode {
    let root = scene.rootNode
    let (center, _) = modelBounds(for: root)

    let container = SCNNode()
    container.position = SCNVector3(-center.x * scale, -center.y * scale, -center.z * scale)
    container.scale = SCNVector3(scale, scale, scale)

    let children = root.childNodes
    for child in children {
      if child.camera != nil || child.light != nil {
        continue
      }
      child.removeFromParentNode()
      container.addChildNode(child)
    }
    root.addChildNode(container)

    let (centered, _) = modelBounds(for: root)
    container.position.x -= centered.x
    container.position.y -= centered.y
    container.position.z -= centered.z
    return container
  }

  private static func applyNaturalAnatomyMaterials(on root: SCNNode, splitSkeleton: Bool) {
    // Deep anatomical muscle — crimson/maroon rather than flat coral
    let muscle = UIColor(red: 0.55, green: 0.20, blue: 0.22, alpha: 1)
    let bone = UIColor(red: 0.95, green: 0.93, blue: 0.90, alpha: 1)
    let muscleRGB = SIMD3<Float>(0.55, 0.20, 0.22)
    let boneRGB = SIMD3<Float>(0.95, 0.93, 0.90)

    root.enumerateHierarchy { node, _ in
      node.isHidden = false
      node.opacity = 1
      guard let geometry = node.geometry else { return }

      for material in geometry.materials {
        material.isDoubleSided = true
        material.lightingModel = .physicallyBased
        material.metalness.contents = 0.0
        material.roughness.contents = 0.5
        material.emission.contents = UIColor.black
        material.emission.intensity = 0
      }

      guard splitSkeleton else {
        for material in geometry.materials {
          let hasTexture = material.diffuse.contents != nil && !(material.diffuse.contents is UIColor)
          if hasTexture {
            // Keep the authored colour + normal maps: they carry the fibre detail.
            material.diffuse.intensity = 1.0
            material.normal.intensity = 1.0
            material.roughness.contents = 0.48
          } else if isNearWhite(material.diffuse.contents) {
            material.diffuse.contents = muscle
            material.roughness.contents = 0.55
          }
          // Thin moist sheen on tissue, the main cue that reads as "real" rather than plastic.
          material.clearCoat.contents = 0.22
          material.clearCoatRoughness.contents = 0.35
        }
        return
      }

      let (minX, maxX) = xExtents(of: node, in: root)
      let centerX = (minX + maxX) / 2
      let straddles = minX < -0.02 && maxX > 0.02 && (maxX - minX) > 0.08

      if straddles, let colored = geometryWithSplitVertexColors(
        geometry,
        node: node,
        root: root,
        muscle: muscleRGB,
        bone: boneRGB
      ) {
        colored.materials = geometry.materials
        for material in colored.materials {
          material.lightingModel = .physicallyBased
          material.diffuse.contents = UIColor.white
          material.metalness.contents = 0.03
          material.roughness.contents = 0.66
          material.locksAmbientWithDiffuse = true
        }
        node.geometry = colored
      } else {
        let isBone = centerX >= 0
        let color = isBone ? bone : muscle
        for material in geometry.materials {
          material.diffuse.contents = color
          if isBone {
            material.metalness.contents = 0.12
            material.roughness.contents = 0.42
          } else {
            material.metalness.contents = 0.03
            material.roughness.contents = 0.68
          }
        }
      }
    }
  }

  private static func xExtents(of node: SCNNode, in root: SCNNode) -> (Float, Float) {
    let box = node.boundingBox
    let corners = [
      SCNVector3(box.min.x, box.min.y, box.min.z),
      SCNVector3(box.min.x, box.min.y, box.max.z),
      SCNVector3(box.min.x, box.max.y, box.min.z),
      SCNVector3(box.min.x, box.max.y, box.max.z),
      SCNVector3(box.max.x, box.min.y, box.min.z),
      SCNVector3(box.max.x, box.min.y, box.max.z),
      SCNVector3(box.max.x, box.max.y, box.min.z),
      SCNVector3(box.max.x, box.max.y, box.max.z),
    ]
    var minX = Float.greatestFiniteMagnitude
    var maxX = -Float.greatestFiniteMagnitude
    for corner in corners {
      let local = node.convertPosition(corner, to: root)
      minX = min(minX, local.x)
      maxX = max(maxX, local.x)
    }
    return (minX, maxX)
  }

  private static func geometryWithSplitVertexColors(
    _ geometry: SCNGeometry,
    node: SCNNode,
    root: SCNNode,
    muscle: SIMD3<Float>,
    bone: SIMD3<Float>
  ) -> SCNGeometry? {
    guard let vertexSource = geometry.sources(for: .vertex).first,
          vertexSource.usesFloatComponents,
          vertexSource.componentsPerVector >= 3 else { return nil }

    let count = vertexSource.vectorCount
    let stride = vertexSource.dataStride
    let offset = vertexSource.dataOffset
    var colors = [Float](repeating: 0, count: count * 3)

    vertexSource.data.withUnsafeBytes { buffer in
      guard let base = buffer.baseAddress else { return }
      for i in 0..<count {
        let ptr = base.advanced(by: i * stride + offset).assumingMemoryBound(to: Float.self)
        let local = node.convertPosition(SCNVector3(ptr[0], ptr[1], ptr[2]), to: root)
        let t = min(max((local.x + 0.015) / 0.03, 0), 1)
        let rgb = muscle + (bone - muscle) * t
        colors[i * 3] = rgb.x
        colors[i * 3 + 1] = rgb.y
        colors[i * 3 + 2] = rgb.z
      }
    }

    let colorSource = SCNGeometrySource(
      data: Data(bytes: colors, count: colors.count * MemoryLayout<Float>.size),
      semantic: .color,
      vectorCount: count,
      usesFloatComponents: true,
      componentsPerVector: 3,
      bytesPerComponent: MemoryLayout<Float>.size,
      dataOffset: 0,
      dataStride: MemoryLayout<Float>.size * 3
    )
    let sources = geometry.sources.filter { $0.semantic != .color } + [colorSource]
    return SCNGeometry(sources: sources, elements: geometry.elements)
  }

  private static func isNearWhite(_ contents: Any?) -> Bool {
    guard let color = contents as? UIColor else { return contents == nil }
    var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
    if color.getRed(&r, green: &g, blue: &b, alpha: &a) {
      let maxC = max(r, max(g, b))
      let minC = min(r, min(g, b))
      let sat = maxC > 0.001 ? (maxC - minC) / maxC : 0
      return sat < 0.18 && maxC > 0.4
    }
    var w: CGFloat = 0
    if color.getWhite(&w, alpha: &a) {
      return w > 0.4
    }
    return false
  }

  private static func addLights(to root: SCNNode, accent: UIColor, accentIntensity: CGFloat, naturalColor: Bool = false) {
    if naturalColor {
      addStudioLights(to: root)
      return
    }
    let directional = SCNNode()
    directional.light = SCNLight()
    directional.light?.type = .directional
    directional.light?.intensity = naturalColor ? 1100 : 1600
    directional.light?.color = naturalColor ? UIColor(red: 1, green: 0.97, blue: 0.94, alpha: 1) : UIColor.white
    directional.position = SCNVector3(3.2, 4.5, 3.8)
    directional.eulerAngles = SCNVector3(-Float.pi / 5, Float.pi / 7, 0)
    root.addChildNode(directional)

    let fill = SCNNode()
    fill.light = SCNLight()
    fill.light?.type = .directional
    fill.light?.intensity = naturalColor ? 520 : 800
    fill.light?.color = UIColor.white
    fill.position = SCNVector3(-2.4, 1.8, 2.2)
    root.addChildNode(fill)

    let ambient = SCNNode()
    ambient.light = SCNLight()
    ambient.light?.type = .ambient
    ambient.light?.intensity = naturalColor ? 420 : 700
    ambient.light?.color = UIColor.white
    root.addChildNode(ambient)

    let accentLight = SCNNode()
    accentLight.light = SCNLight()
    accentLight.light?.type = .directional
    accentLight.light?.intensity = accentIntensity
    accentLight.position = SCNVector3(-1.6, 0.4, -2.4)
    accentLight.light?.color = accent
    root.addChildNode(accentLight)
  }

  /// Three-point studio rig: warm shadow-casting key, soft cool fill, strong back rim.
  private static func addStudioLights(to root: SCNNode) {
    let key = SCNNode()
    key.light = SCNLight()
    key.light?.type = .directional
    key.light?.intensity = 1250
    key.light?.color = UIColor(red: 1.0, green: 0.96, blue: 0.91, alpha: 1)
    key.light?.castsShadow = true
    key.light?.shadowMode = .deferred
    key.light?.shadowRadius = 6
    key.light?.shadowSampleCount = 16
    key.light?.shadowMapSize = CGSize(width: 2048, height: 2048)
    key.light?.shadowColor = UIColor.black.withAlphaComponent(0.55)
    key.light?.orthographicScale = 2.5
    key.eulerAngles = SCNVector3(-Float.pi / 4, Float.pi / 5, 0)
    root.addChildNode(key)

    let fill = SCNNode()
    fill.light = SCNLight()
    fill.light?.type = .directional
    fill.light?.intensity = 280
    fill.light?.color = UIColor(red: 0.86, green: 0.91, blue: 1.0, alpha: 1)
    fill.eulerAngles = SCNVector3(-Float.pi / 10, -Float.pi / 3, 0)
    root.addChildNode(fill)

    // Rim from behind: outlines the body against the black stage.
    let rim = SCNNode()
    rim.light = SCNLight()
    rim.light?.type = .directional
    rim.light?.intensity = 900
    rim.light?.color = UIColor(red: 0.92, green: 0.95, blue: 1.0, alpha: 1)
    rim.eulerAngles = SCNVector3(-Float.pi / 8, Float.pi, 0)
    root.addChildNode(rim)

    let ambient = SCNNode()
    ambient.light = SCNLight()
    ambient.light?.type = .ambient
    ambient.light?.intensity = 120
    root.addChildNode(ambient)
  }

  /// Equirectangular studio gradient used for image-based lighting.
  private static func studioEnvironmentImage() -> UIImage {
    let size = CGSize(width: 512, height: 256)
    return UIGraphicsImageRenderer(size: size).image { ctx in
      let cg = ctx.cgContext
      let colors = [
        UIColor(white: 1.0, alpha: 1).cgColor,   // overhead softbox
        UIColor(white: 0.62, alpha: 1).cgColor,
        UIColor(white: 0.18, alpha: 1).cgColor,  // horizon
        UIColor(white: 0.04, alpha: 1).cgColor,  // floor
      ] as CFArray
      let gradient = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: colors, locations: [0, 0.22, 0.52, 1])!
      cg.drawLinearGradient(gradient, start: .zero, end: CGPoint(x: 0, y: size.height), options: [])
      // Two vertical strip lights for long highlights along the limbs.
      cg.setFillColor(UIColor(white: 1, alpha: 0.85).cgColor)
      cg.fill(CGRect(x: size.width * 0.18, y: size.height * 0.15, width: 18, height: size.height * 0.4))
      cg.fill(CGRect(x: size.width * 0.68, y: size.height * 0.15, width: 14, height: size.height * 0.4))
    }
  }

  private static func setupCamera(on sceneView: SCNView, in scene: SCNScene, distance: Float, fieldOfView: CGFloat, hdr: Bool = false) {
    let cameraNode = SCNNode()
    cameraNode.camera = SCNCamera()
    cameraNode.camera?.fieldOfView = fieldOfView
    cameraNode.camera?.automaticallyAdjustsZRange = true
    cameraNode.camera?.wantsHDR = hdr
    if hdr {
      cameraNode.camera?.wantsExposureAdaptation = false
      cameraNode.camera?.exposureOffset = -0.1
      cameraNode.camera?.minimumExposure = -1
      cameraNode.camera?.maximumExposure = 1
      cameraNode.camera?.contrast = 0.12
      cameraNode.camera?.saturation = 1.05
      cameraNode.camera?.bloomIntensity = 0
      // Darkens creases between muscles so the form reads in 3D.
      cameraNode.camera?.screenSpaceAmbientOcclusionIntensity = 1.1
      cameraNode.camera?.screenSpaceAmbientOcclusionRadius = 0.06
      cameraNode.camera?.screenSpaceAmbientOcclusionNormalThreshold = 0.3
      cameraNode.camera?.screenSpaceAmbientOcclusionDepthThreshold = 0.2
    }
    cameraNode.position = SCNVector3(0, 0, distance)
    cameraNode.look(at: SCNVector3(0, 0, 0))
    scene.rootNode.addChildNode(cameraNode)
    sceneView.pointOfView = cameraNode
    sceneView.defaultCameraController.target = SCNVector3(0, 0, 0)
    sceneView.defaultCameraController.pointOfView = cameraNode
  }

  static func showPlaceholder(in sceneView: SCNView) {
    let scene = SCNScene()
    let sphere = SCNSphere(radius: 0.4)
    sphere.firstMaterial?.diffuse.contents = UIColor.systemPurple
    sphere.firstMaterial?.emission.contents = UIColor.purple.withAlphaComponent(0.25)
    scene.rootNode.addChildNode(SCNNode(geometry: sphere))
    sceneView.scene = scene
    sceneView.allowsCameraControl = true
  }
}
