package com.hifzloop.app.widget

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import androidx.glance.appwidget.action.actionStartActivity
import androidx.glance.appwidget.cornerRadius
import androidx.glance.appwidget.provideContent
import androidx.glance.background
import androidx.glance.layout.Alignment
import androidx.glance.layout.Column
import androidx.glance.layout.Row
import androidx.glance.layout.Spacer
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.fillMaxWidth
import androidx.glance.layout.height
import androidx.glance.layout.padding
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextStyle
import androidx.glance.unit.ColorProvider

/**
 * Jetpack Glance Home Screen Widget for HifzLoop ("Today's Hifz").
 */
class HifzLoopWidget : GlanceAppWidget() {

    override suspend fun provideGlance(context: Context, id: GlanceId) {
        val prefs = context.getSharedPreferences("hifzloop_widget", Context.MODE_PRIVATE)
        val surahName = prefs.getString("surah_name", "Al-Jinn") ?: "Al-Jinn"
        val ayahRange = prefs.getString("ayah_range", "Ayahs 1–5") ?: "Ayahs 1–5"
        val stageText = prefs.getString("stage_text", "Stage 2 · Rep 2/3") ?: "Stage 2 · Rep 2/3"
        val dueCount = prefs.getInt("due_count", 3)

        provideContent {
            HifzLoopWidgetContent(
                surahName = surahName,
                ayahRange = ayahRange,
                stageText = stageText,
                dueCount = dueCount,
                launchIntent = Intent(Intent.ACTION_VIEW, Uri.parse("hifzloop://start-today"))
            )
        }
    }

    @Composable
    private fun HifzLoopWidgetContent(
        surahName: String,
        ayahRange: String,
        stageText: String,
        dueCount: Int,
        launchIntent: Intent
    ) {
        val teal = ColorProvider(Color(0xFF0F5C6E))
        val coral = ColorProvider(Color(0xFFE86F51))
        val sand = ColorProvider(Color(0xFFFBF7F0))
        val white = ColorProvider(Color.White)

        Column(
            modifier = GlanceModifier
                .fillMaxSize()
                .background(teal)
                .cornerRadius(22.dp)
                .padding(14.dp)
                .clickable(actionStartActivity(launchIntent))
        ) {
            Row(
                modifier = GlanceModifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "TODAY'S HIFZ",
                    style = TextStyle(color = white, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                )
                Spacer(modifier = GlanceModifier.defaultWeight())
                if (dueCount > 0) {
                    Text(
                        text = "$dueCount due",
                        modifier = GlanceModifier
                            .background(coral)
                            .cornerRadius(99.dp)
                            .padding(horizontal = 8.dp, vertical = 3.dp),
                        style = TextStyle(color = white, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                    )
                }
            }
            Spacer(modifier = GlanceModifier.defaultWeight())
            Text(
                text = surahName,
                style = TextStyle(color = white, fontSize = 20.sp, fontWeight = FontWeight.Bold)
            )
            Text(
                text = "$ayahRange · $stageText",
                style = TextStyle(color = sand, fontSize = 12.sp)
            )
            Spacer(modifier = GlanceModifier.height(8.dp))
            Text(
                text = "▶  Start Loop",
                modifier = GlanceModifier
                    .background(sand)
                    .cornerRadius(99.dp)
                    .padding(horizontal = 12.dp, vertical = 6.dp),
                style = TextStyle(color = teal, fontSize = 12.sp, fontWeight = FontWeight.Bold)
            )
        }
    }
}

class HifzLoopWidgetReceiver : GlanceAppWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = HifzLoopWidget()
}
