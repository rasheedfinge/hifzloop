package com.hifzloop.app.auto

import android.content.Intent
import android.os.Bundle
import android.support.v4.media.MediaBrowserCompat
import android.support.v4.media.MediaDescriptionCompat
import android.support.v4.media.MediaMetadataCompat
import android.support.v4.media.session.MediaSessionCompat
import android.support.v4.media.session.PlaybackStateCompat
import androidx.media.MediaBrowserServiceCompat

/**
 * Android Auto MediaBrowserServiceCompat for HifzLoop.
 * Register this service in AndroidManifest.xml with action android.media.browse.MediaBrowserService
 * and meta-data com.google.android.gms.car.application -> @xml/automotive_app_desc.
 */
class HifzLoopMediaBrowserService : MediaBrowserServiceCompat() {

    companion object {
        const val ROOT_ID = "hifzloop_root"
        const val TAB_TODAY = "hifzloop_today"
        const val TAB_DUE = "hifzloop_due"
        const val TAB_SURAHS = "hifzloop_surahs"

        const val ACTION_REPEAT_CHUNK = "com.hifzloop.ACTION_REPEAT_CHUNK"
        const val ACTION_NEXT_STAGE = "com.hifzloop.ACTION_NEXT_STAGE"
        const val ACTION_LOCK_IN = "com.hifzloop.ACTION_LOCK_IN"
        const val BROADCAST_BRIDGE = "com.hifzloop.MEDIA_COMMAND"
    }

    private lateinit var mediaSession: MediaSessionCompat

    override fun onCreate() {
        super.onCreate()
        mediaSession = MediaSessionCompat(this, "HifzLoopSession").apply {
            setCallback(sessionCallback)
            setPlaybackState(buildPlaybackState(PlaybackStateCompat.STATE_PAUSED))
            setMetadata(
                MediaMetadataCompat.Builder()
                    .putString(MediaMetadataCompat.METADATA_KEY_TITLE, "Al-Jinn · Ayahs 1–5")
                    .putString(MediaMetadataCompat.METADATA_KEY_ARTIST, "Islam Sobhi — HifzLoop")
                    .putString(MediaMetadataCompat.METADATA_KEY_ALBUM, "Stage 2 · Rep 2/3")
                    .build()
            )
            isActive = true
        }
        sessionToken = mediaSession.sessionToken
    }

    override fun onDestroy() {
        mediaSession.release()
        super.onDestroy()
    }

    override fun onGetRoot(
        clientPackageName: String,
        clientUid: Int,
        rootHints: Bundle?
    ): BrowserRoot {
        return BrowserRoot(ROOT_ID, null)
    }

    override fun onLoadChildren(
        parentId: String,
        result: Result<MutableList<MediaBrowserCompat.MediaItem>>
    ) {
        val items = mutableListOf<MediaBrowserCompat.MediaItem>()
        when (parentId) {
            ROOT_ID -> {
                items.add(playableItem(TAB_TODAY, "Continue Today's Hifz", "Due reviews first, then next chunk"))
                items.add(playableItem(TAB_DUE, "Due for Review", "Quick spaced-repetition recall"))
                items.add(browsableItem(TAB_SURAHS, "My 30 Surahs", "Hands-free memorization playlist"))
            }
            TAB_SURAHS -> {
                listOf(
                    "72" to "72. Al-Jinn",
                    "67" to "67. Al-Mulk",
                    "36" to "36. Ya-Sin",
                    "55" to "55. Ar-Rahman",
                    "56" to "56. Al-Waqi'ah",
                    "18" to "18. Al-Kahf"
                ).forEach { (id, title) ->
                    items.add(playableItem("surah_$id", title, "Tap to start 5-stage loop"))
                }
            }
        }
        result.sendResult(items)
    }

    private val sessionCallback = object : MediaSessionCompat.Callback() {
        override fun onPlay() {
            dispatchToWeb("play")
            mediaSession.setPlaybackState(buildPlaybackState(PlaybackStateCompat.STATE_PLAYING))
        }

        override fun onPause() {
            dispatchToWeb("pause")
            mediaSession.setPlaybackState(buildPlaybackState(PlaybackStateCompat.STATE_PAUSED))
        }

        override fun onSkipToNext() {
            dispatchToWeb(ACTION_LOCK_IN)
        }

        override fun onSkipToPrevious() {
            dispatchToWeb(ACTION_REPEAT_CHUNK)
        }

        override fun onPlayFromMediaId(mediaId: String?, extras: Bundle?) {
            dispatchToWeb("play_media:$mediaId")
            mediaSession.setPlaybackState(buildPlaybackState(PlaybackStateCompat.STATE_PLAYING))
        }

        override fun onCustomAction(action: String?, extras: Bundle?) {
            if (action != null) dispatchToWeb(action)
        }
    }

    private fun buildPlaybackState(state: Int): PlaybackStateCompat {
        val actions = PlaybackStateCompat.ACTION_PLAY or
            PlaybackStateCompat.ACTION_PAUSE or
            PlaybackStateCompat.ACTION_PLAY_PAUSE or
            PlaybackStateCompat.ACTION_SKIP_TO_NEXT or
            PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS

        return PlaybackStateCompat.Builder()
            .setActions(actions)
            .setState(state, PlaybackStateCompat.PLAYBACK_POSITION_UNKNOWN, 1.0f)
            .addCustomAction(
                PlaybackStateCompat.CustomAction.Builder(
                    ACTION_REPEAT_CHUNK,
                    "Repeat Chunk",
                    android.R.drawable.ic_menu_revert
                ).build()
            )
            .addCustomAction(
                PlaybackStateCompat.CustomAction.Builder(
                    ACTION_NEXT_STAGE,
                    "Next Stage",
                    android.R.drawable.ic_media_ff
                ).build()
            )
            .addCustomAction(
                PlaybackStateCompat.CustomAction.Builder(
                    ACTION_LOCK_IN,
                    "Lock In & Advance",
                    android.R.drawable.ic_lock_lock
                ).build()
            )
            .build()
    }

    private fun dispatchToWeb(command: String) {
        sendBroadcast(Intent(BROADCAST_BRIDGE).putExtra("command", command))
    }

    private fun playableItem(id: String, title: String, subtitle: String) =
        MediaBrowserCompat.MediaItem(
            MediaDescriptionCompat.Builder()
                .setMediaId(id)
                .setTitle(title)
                .setSubtitle(subtitle)
                .build(),
            MediaBrowserCompat.MediaItem.FLAG_PLAYABLE
        )

    private fun browsableItem(id: String, title: String, subtitle: String) =
        MediaBrowserCompat.MediaItem(
            MediaDescriptionCompat.Builder()
                .setMediaId(id)
                .setTitle(title)
                .setSubtitle(subtitle)
                .build(),
            MediaBrowserCompat.MediaItem.FLAG_BROWSABLE
        )
}
