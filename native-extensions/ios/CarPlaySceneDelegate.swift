import AVFoundation
import CarPlay
import MediaPlayer
import UIKit

/// Shared loop snapshot written by the HifzLoop Capacitor bridge (App Group UserDefaults).
struct HifzLoopSharedState: Codable {
    let surahId: Int
    let surahName: String
    let arabicName: String
    let ayahRange: String
    let stageIndex: Int
    let stageLabel: String
    let repeatIndex: Int
    let repeatTotal: Int
    let chunkSize: String
    let dueCount: Int
    let isPlaying: Bool
    let reciterName: String
    let progressPercent: Double
}

/// Bridge notification names observed by the Capacitor native plugin.
extension Notification.Name {
    static let hifzLoopStartToday = Notification.Name("com.hifzloop.action.startToday")
    static let hifzLoopSelectSurah = Notification.Name("com.hifzloop.action.selectSurah")
    static let hifzLoopRepeatChunk = Notification.Name("com.hifzloop.action.repeatChunk")
    static let hifzLoopNextStage = Notification.Name("com.hifzloop.action.nextStage")
    static let hifzLoopLockInAdvance = Notification.Name("com.hifzloop.action.lockInAdvance")
    static let hifzLoopRestartCurrentAyah = Notification.Name("com.hifzloop.action.restartCurrentAyah")
}

/// Apple CarPlay Audio template scene delegate for HifzLoop.
/// Requires the Apple CarPlay Audio entitlement (`com.apple.developer.carplay-audio`).
final class CarPlaySceneDelegate: UIResponder, CPTemplateApplicationSceneDelegate {
    private var interfaceController: CPInterfaceController?
    private let appGroupId = "group.com.hifzloop.app"
    private var interruptionObserver: NSObjectProtocol?

    func templateApplicationScene(
        _ templateApplicationScene: CPTemplateApplicationScene,
        didConnect interfaceController: CPInterfaceController
    ) {
        self.interfaceController = interfaceController
        configureAudioSession()
        configureNowPlayingButtons()
        observeAudioInterruptions()

        let tabBar = buildRootTabBar()
        interfaceController.setRootTemplate(tabBar, animated: true, completion: nil)
    }

    func templateApplicationScene(
        _ templateApplicationScene: CPTemplateApplicationScene,
        didDisconnectInterfaceController interfaceController: CPInterfaceController
    ) {
        if let observer = interruptionObserver {
            NotificationCenter.default.removeObserver(observer)
            interruptionObserver = nil
        }
        self.interfaceController = nil
    }

    // MARK: - Root CPTabBarTemplate

    private func buildRootTabBar() -> CPTabBarTemplate {
        let state = loadSharedState()

        // Tab 1: Continue Today's Hifz
        let continueItem = CPListItem(
            text: "Continue Today's Hifz",
            detailText: "\(state.surahName) · Ayahs \(state.ayahRange) · Stage \(state.stageIndex + 1)/5"
        )
        continueItem.handler = { [weak self] _, completion in
            NotificationCenter.default.post(name: .hifzLoopStartToday, object: nil)
            self?.pushNowPlaying()
            completion()
        }

        let todayList = CPListTemplate(
            title: "Today's Hifz",
            sections: [CPListSection(items: [continueItem], header: "Hands-Free Loop", sectionIndexTitle: nil)]
        )
        todayList.tabTitle = "Today"
        todayList.tabImage = UIImage(systemName: "play.circle.fill")

        // Tab 2: Due for Review
        let dueItem = CPListItem(
            text: state.dueCount > 0 ? "\(state.dueCount) chunks due for review" : "All reviews caught up",
            detailText: "Quick 1-rep recall before your next new chunk"
        )
        dueItem.handler = { [weak self] _, completion in
            NotificationCenter.default.post(name: .hifzLoopStartToday, object: nil)
            self?.pushNowPlaying()
            completion()
        }

        let dueList = CPListTemplate(
            title: "Due for Review",
            sections: [CPListSection(items: [dueItem])]
        )
        dueList.tabTitle = "Review"
        dueList.tabImage = UIImage(systemName: "clock.arrow.circlepath")

        // Tab 3: My 30 Surahs
        let featuredSurahs: [(Int, String, String)] = [
            (72, "Al-Jinn", "28 ayat · Offline ready"),
            (67, "Al-Mulk", "30 ayat · Offline ready"),
            (36, "Ya-Sin", "83 ayat · Offline ready"),
            (55, "Ar-Rahman", "78 ayat · Offline ready"),
            (56, "Al-Waqi'ah", "96 ayat · Offline ready"),
            (18, "Al-Kahf", "110 ayat · Offline ready"),
        ]
        let surahItems: [CPListItem] = featuredSurahs.map { (surahId, name, detail) in
            let item = CPListItem(text: "\(surahId). \(name)", detailText: detail)
            item.handler = { [weak self] _, completion in
                NotificationCenter.default.post(
                    name: .hifzLoopSelectSurah,
                    object: nil,
                    userInfo: ["surahId": surahId]
                )
                self?.pushNowPlaying()
                completion()
            }
            return item
        }
        let surahsList = CPListTemplate(
            title: "My 30 Surahs",
            sections: [CPListSection(items: surahItems)]
        )
        surahsList.tabTitle = "Surahs"
        surahsList.tabImage = UIImage(systemName: "book.fill")

        return CPTabBarTemplate(templates: [todayList, dueList, surahsList])
    }

    // MARK: - CPNowPlayingTemplate Custom Buttons

    private func configureNowPlayingButtons() {
        let nowPlaying = CPNowPlayingTemplate.shared

        let repeatBtn = CPNowPlayingImageButton(
            image: UIImage(systemName: "arrow.counterclockwise") ?? UIImage()
        ) { _ in
            NotificationCenter.default.post(name: .hifzLoopRepeatChunk, object: nil)
        }

        let nextStageBtn = CPNowPlayingImageButton(
            image: UIImage(systemName: "forward.end.fill") ?? UIImage()
        ) { _ in
            NotificationCenter.default.post(name: .hifzLoopNextStage, object: nil)
        }

        let lockInBtn = CPNowPlayingImageButton(
            image: UIImage(systemName: "lock.fill") ?? UIImage()
        ) { _ in
            NotificationCenter.default.post(name: .hifzLoopLockInAdvance, object: nil)
        }

        nowPlaying.updateNowPlayingButtons([repeatBtn, nextStageBtn, lockInBtn])
        nowPlaying.isUpNextButtonEnabled = false
        nowPlaying.isAlbumArtistButtonEnabled = false

        // Map steering-wheel next/previous track buttons to Lock In & Repeat Chunk
        let remote = MPRemoteCommandCenter.shared()
        remote.nextTrackCommand.isEnabled = true
        remote.nextTrackCommand.addTarget { _ in
            NotificationCenter.default.post(name: .hifzLoopLockInAdvance, object: nil)
            return .success
        }
        remote.previousTrackCommand.isEnabled = true
        remote.previousTrackCommand.addTarget { _ in
            NotificationCenter.default.post(name: .hifzLoopRepeatChunk, object: nil)
            return .success
        }
    }

    private func pushNowPlaying() {
        interfaceController?.pushTemplate(CPNowPlayingTemplate.shared, animated: true, completion: nil)
    }

    // MARK: - AVAudioSession & Smart Interruptions (Maps / Calls)

    private func configureAudioSession() {
        let session = AVAudioSession.sharedInstance()
        do {
            try session.setCategory(.playback, mode: .spokenAudio, options: [.allowBluetoothA2DP])
            try session.setActive(true)
        } catch {
            print("[HifzLoop CarPlay] AVAudioSession setup error: \(error.localizedDescription)")
        }
    }

    private func observeAudioInterruptions() {
        interruptionObserver = NotificationCenter.default.addObserver(
            forName: AVAudioSession.interruptionNotification,
            object: AVAudioSession.sharedInstance(),
            queue: .main
        ) { notification in
            guard
                let info = notification.userInfo,
                let typeValue = info[AVAudioSessionInterruptionTypeKey] as? UInt,
                let type = AVAudioSession.InterruptionType(rawValue: typeValue)
            else { return }

            switch type {
            case .began:
                // Pause cleanly when Apple Maps speaks or a phone call arrives
                MPNowPlayingInfoCenter.default().playbackState = .paused
            case .ended:
                if let optValue = info[AVAudioSessionInterruptionOptionKey] as? UInt {
                    let options = AVAudioSession.InterruptionOptions(rawValue: optValue)
                    if options.contains(.shouldResume) {
                        // Resume from the start of the current ayah rather than mid-word
                        NotificationCenter.default.post(name: .hifzLoopRestartCurrentAyah, object: nil)
                    }
                }
            @unknown default:
                break
            }
        }
    }

    private func loadSharedState() -> HifzLoopSharedState {
        if let defaults = UserDefaults(suiteName: appGroupId),
           let data = defaults.data(forKey: "hifzloop_shared_state"),
           let decoded = try? JSONDecoder().decode(HifzLoopSharedState.self, from: data) {
            return decoded
        }
        return HifzLoopSharedState(
            surahId: 72,
            surahName: "Al-Jinn",
            arabicName: "سُورَةُ الجِنِّ",
            ayahRange: "1–5",
            stageIndex: 1,
            stageLabel: "Along",
            repeatIndex: 2,
            repeatTotal: 3,
            chunkSize: "medium",
            dueCount: 3,
            isPlaying: false,
            reciterName: "Islam Sobhi",
            progressPercent: 44.5
        )
    }
}
