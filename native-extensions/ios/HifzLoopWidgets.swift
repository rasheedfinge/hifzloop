import ActivityKit
import AppIntents
import SwiftUI
import WidgetKit

// MARK: - Tala Tide Palette

private extension Color {
    static let talaTealTop = Color(red: 0.118, green: 0.525, blue: 0.627)     // #1E86A0
    static let talaTealDeep = Color(red: 0.059, green: 0.361, blue: 0.431)    // #0F5C6E
    static let talaSand = Color(red: 0.984, green: 0.969, blue: 0.941)        // #FBF7F0
    static let talaCoral = Color(red: 0.910, green: 0.435, blue: 0.318)       // #E86F51
    static let talaInk = Color(red: 0.071, green: 0.204, blue: 0.227)         // #12343A
}

// MARK: - Timeline Entry & Provider

struct HifzWidgetEntry: TimelineEntry {
    let date: Date
    let surahName: String
    let ayahRange: String
    let stageText: String
    let dueCount: Int
    let masteredChunks: Int
    let totalChunks: Int
    let quranPercent: Double
}

struct HifzWidgetProvider: TimelineProvider {
    private let appGroupId = "group.com.hifzloop.app"

    func placeholder(in context: Context) -> HifzWidgetEntry {
        sampleEntry()
    }

    func getSnapshot(in context: Context, completion: @escaping (HifzWidgetEntry) -> Void) {
        completion(loadEntry())
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<HifzWidgetEntry>) -> Void) {
        let entry = loadEntry()
        let nextUpdate = Calendar.current.date(byAdding: .minute, value: 30, to: Date()) ?? Date()
        completion(Timeline(entries: [entry], policy: .after(nextUpdate)))
    }

    private func sampleEntry() -> HifzWidgetEntry {
        HifzWidgetEntry(
            date: Date(),
            surahName: "Al-Jinn",
            ayahRange: "Ayahs 1–5",
            stageText: "Stage 2 · Rep 2/3",
            dueCount: 3,
            masteredChunks: 42,
            totalChunks: 180,
            quranPercent: 44.5
        )
    }

    private func loadEntry() -> HifzWidgetEntry {
        guard let defaults = UserDefaults(suiteName: appGroupId) else { return sampleEntry() }
        return HifzWidgetEntry(
            date: Date(),
            surahName: defaults.string(forKey: "widget_surah_name") ?? "Al-Jinn",
            ayahRange: defaults.string(forKey: "widget_ayah_range") ?? "Ayahs 1–5",
            stageText: defaults.string(forKey: "widget_stage_text") ?? "Stage 1 · Listen",
            dueCount: defaults.integer(forKey: "widget_due_count"),
            masteredChunks: defaults.integer(forKey: "widget_mastered_chunks"),
            totalChunks: max(1, defaults.integer(forKey: "widget_total_chunks")),
            quranPercent: defaults.double(forKey: "widget_quran_percent") > 0
                ? defaults.double(forKey: "widget_quran_percent")
                : 44.5
        )
    }
}

// MARK: - 1. Today's Hifz Home Screen Widget (Small & Medium)

struct TodaysHifzWidgetView: View {
    let entry: HifzWidgetEntry
    @Environment(\.widgetFamily) private var family

    var body: some View {
        ZStack(alignment: .bottomLeading) {
            LinearGradient(
                colors: [.talaTealTop, .talaTealDeep],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )
            VStack(alignment: .leading, spacing: 6) {
                HStack {
                    Text("TODAY'S HIFZ")
                        .font(.system(size: 10, weight: .bold))
                        .tracking(1)
                        .foregroundStyle(.white.opacity(0.82))
                    Spacer()
                    if entry.dueCount > 0 {
                        Text("\(entry.dueCount) due")
                            .font(.system(size: 10, weight: .bold))
                            .padding(.horizontal, 7)
                            .padding(.vertical, 3)
                            .background(Color.talaCoral)
                            .foregroundStyle(.white)
                            .clipShape(Capsule())
                    }
                }
                Spacer()
                Text(entry.surahName)
                    .font(.system(size: family == .systemSmall ? 18 : 22, weight: .bold))
                    .foregroundStyle(.white)
                Text("\(entry.ayahRange) · \(entry.stageText)")
                    .font(.system(size: 12, weight: .medium))
                    .foregroundStyle(.white.opacity(0.88))
                    .lineLimit(1)
                Link(destination: URL(string: "hifzloop://start-today")!) {
                    Label("Start Loop", systemImage: "play.fill")
                        .font(.system(size: 12, weight: .semibold))
                        .padding(.horizontal, 12)
                        .padding(.vertical, 6)
                        .background(Color.talaSand)
                        .foregroundStyle(Color.talaTealDeep)
                        .clipShape(Capsule())
                }
                .padding(.top, 2)
            }
            .padding(14)
        }
        .containerBackground(Color.talaTealDeep, for: .widget)
    }
}

struct TodaysHifzWidget: Widget {
    let kind = "TodaysHifzWidget"
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: HifzWidgetProvider()) { entry in
            TodaysHifzWidgetView(entry: entry)
        }
        .configurationDisplayName("Today's Hifz")
        .description("One-tap launch into your active chunk and due spaced-repetition reviews.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}

// MARK: - 2. Quran Progress Ring Widget (Medium)

struct QuranProgressWidgetView: View {
    let entry: HifzWidgetEntry

    var body: some View {
        HStack(spacing: 16) {
            ZStack {
                Circle()
                    .stroke(Color.talaTealTop.opacity(0.16), lineWidth: 10)
                Circle()
                    .trim(from: 0, to: min(1, entry.quranPercent / 100.0))
                    .stroke(
                        AngularGradient(colors: [.talaTealTop, .talaCoral], center: .center),
                        style: StrokeStyle(lineWidth: 10, lineCap: .round)
                    )
                    .rotationEffect(.degrees(-90))
                VStack(spacing: 1) {
                    Text(String(format: "%.1f%%", entry.quranPercent))
                        .font(.system(size: 17, weight: .bold))
                        .foregroundStyle(Color.talaInk)
                    Text("Quran")
                        .font(.system(size: 10, weight: .medium))
                        .foregroundStyle(.secondary)
                }
            }
            .frame(width: 84, height: 84)

            VStack(alignment: .leading, spacing: 5) {
                Text("HIFZLOOP TRACKER")
                    .font(.system(size: 10, weight: .bold))
                    .tracking(0.8)
                    .foregroundStyle(Color.talaTealTop)
                Text("30-Surah Playlist")
                    .font(.system(size: 16, weight: .bold))
                    .foregroundStyle(Color.talaInk)
                Text("\(entry.masteredChunks) of \(entry.totalChunks) chunks mastered")
                    .font(.system(size: 12, weight: .medium))
                    .foregroundStyle(.secondary)
                Text(entry.dueCount > 0 ? "\(entry.dueCount) reviews due today" : "Reviews caught up ✓")
                    .font(.system(size: 11, weight: .semibold))
                    .foregroundStyle(Color.talaCoral)
            }
            Spacer(minLength: 0)
        }
        .padding(16)
        .containerBackground(Color.talaSand, for: .widget)
    }
}

struct QuranProgressWidget: Widget {
    let kind = "QuranProgressWidget"
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: HifzWidgetProvider()) { entry in
            QuranProgressWidgetView(entry: entry)
        }
        .configurationDisplayName("Quran Progress")
        .description("Track your 30-surah Quran page coverage and mastered chunks at a glance.")
        .supportedFamilies([.systemMedium])
    }
}

// MARK: - 3. Lock Screen Circular Due-Count Widget

struct LockScreenDueWidget: Widget {
    let kind = "LockScreenDueWidget"
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: HifzWidgetProvider()) { entry in
            ZStack {
                AccessoryWidgetBackground()
                VStack(spacing: 1) {
                    Text("\(entry.dueCount)")
                        .font(.system(size: 20, weight: .bold))
                    Text("DUE")
                        .font(.system(size: 8, weight: .bold))
                }
            }
            .containerBackground(.clear, for: .widget)
        }
        .configurationDisplayName("Due Reviews Counter")
        .description("Shows how many hifz chunks are due for review today on your Lock Screen.")
        .supportedFamilies([.accessoryCircular])
    }
}

// MARK: - 4. Dynamic Island & Lock Screen Live Activity (ActivityKit)

struct HifzLoopActivityAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        var surahName: String
        var ayahRange: String
        var stageNumber: Int
        var stageLabel: String
        var repeatIndex: Int
        var repeatTotal: Int
        var isPlaying: Bool
        var progress: Double
    }
    var reciterName: String
}

struct ToggleHifzPlayIntent: LiveActivityIntent {
    static var title: LocalizedStringResource = "Pause or Resume HifzLoop"
    func perform() async throws -> some IntentResult {
        NotificationCenter.default.post(name: Notification.Name("com.hifzloop.action.togglePlay"), object: nil)
        return .result()
    }
}

struct LockInChunkIntent: LiveActivityIntent {
    static var title: LocalizedStringResource = "Lock In and Advance Chunk"
    func perform() async throws -> some IntentResult {
        NotificationCenter.default.post(name: Notification.Name("com.hifzloop.action.lockInAdvance"), object: nil)
        return .result()
    }
}

struct HifzLoopLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: HifzLoopActivityAttributes.self) { context in
            // Lock Screen Banner
            VStack(alignment: .leading, spacing: 10) {
                HStack {
                    VStack(alignment: .leading, spacing: 2) {
                        Text("\(context.state.surahName) · Ayahs \(context.state.ayahRange)")
                            .font(.system(size: 15, weight: .bold))
                            .foregroundStyle(.white)
                        Text("Stage \(context.state.stageNumber) · \(context.state.stageLabel) · Rep \(context.state.repeatIndex)/\(context.state.repeatTotal)")
                            .font(.system(size: 12, weight: .medium))
                            .foregroundStyle(.white.opacity(0.85))
                    }
                    Spacer()
                    HStack(spacing: 8) {
                        Button(intent: ToggleHifzPlayIntent()) {
                            Image(systemName: context.state.isPlaying ? "pause.fill" : "play.fill")
                                .font(.system(size: 14, weight: .bold))
                                .frame(width: 34, height: 34)
                                .background(.white.opacity(0.22))
                                .foregroundStyle(.white)
                                .clipShape(Circle())
                        }
                        .buttonStyle(.plain)

                        Button(intent: LockInChunkIntent()) {
                            Image(systemName: "lock.fill")
                                .font(.system(size: 13, weight: .bold))
                                .frame(width: 34, height: 34)
                                .background(Color.talaCoral)
                                .foregroundStyle(.white)
                                .clipShape(Circle())
                        }
                        .buttonStyle(.plain)
                    }
                }
                ProgressView(value: context.state.progress)
                    .tint(Color.talaCoral)
            }
            .padding(14)
            .activityBackgroundTint(Color.talaTealDeep)
            .activitySystemActionForegroundColor(.white)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    VStack(alignment: .leading) {
                        Text(context.state.surahName)
                            .font(.headline)
                        Text("Ayahs \(context.state.ayahRange)")
                            .font(.caption)
                            .foregroundStyle(.secondary)
                    }
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Text("Rep \(context.state.repeatIndex)/\(context.state.repeatTotal)")
                        .font(.caption.bold())
                        .foregroundStyle(Color.talaCoral)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    HStack {
                        Text("Stage \(context.state.stageNumber) · \(context.state.stageLabel)")
                            .font(.caption)
                        Spacer()
                        Button(intent: ToggleHifzPlayIntent()) {
                            Label(context.state.isPlaying ? "Pause" : "Play", systemImage: context.state.isPlaying ? "pause.fill" : "play.fill")
                                .font(.caption.bold())
                        }
                        Button(intent: LockInChunkIntent()) {
                            Label("Lock In", systemImage: "lock.fill")
                                .font(.caption.bold())
                        }
                    }
                }
            } compactLeading: {
                Image(systemName: "waveform.circle.fill")
                    .foregroundStyle(Color.talaTealTop)
            } compactTrailing: {
                Text("\(context.state.repeatIndex)/\(context.state.repeatTotal)")
                    .font(.caption2.bold())
                    .foregroundStyle(Color.talaCoral)
            } minimal: {
                Image(systemName: "waveform")
                    .foregroundStyle(Color.talaCoral)
            }
        }
    }
}

@main
struct HifzLoopWidgetBundle: WidgetBundle {
    var body: some Widget {
        TodaysHifzWidget()
        QuranProgressWidget()
        LockScreenDueWidget()
        HifzLoopLiveActivity()
    }
}
