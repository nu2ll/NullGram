/*

 This is the source code of exteraGram for Android.

 We do not and cannot prevent the use of our code,
 but be respectful and credit the original author.

 Copyright @exteraGram, 2022-2026

 Licensed under the GNU GPL v. 3 or later, with the additional terms
 in ADDITIONAL_TERMS.md at the root of the repository.

*/

package com.exteragram.messenger.badges.source

import com.exteragram.messenger.api.db.ProfileDao
import com.exteragram.messenger.api.dto.BadgeDTO
import com.exteragram.messenger.api.dto.ProfileDTO
import com.exteragram.messenger.api.model.ProfileStatus
import com.exteragram.messenger.api.dto.PeerColorDTO
import java.util.concurrent.ConcurrentHashMap

private data class BadgeInfo(
    val badge: BadgeDTO?,
    val status: ProfileStatus,
    val canChangeBadge: Boolean,
    val number: Int?,
    val nameColor: PeerColorDTO?,
    val profileColor: PeerColorDTO?,
    val canChangeStyle: Boolean
)

class ApiBadgeSource(private val profileDao: ProfileDao) : BadgeSource {

    private val cache = ConcurrentHashMap<Long, BadgeInfo>()

    override fun getBadge(id: Long, isUser: Boolean): BadgeDTO? {
        return cache[id]?.badge
    }

    fun isDeveloper(id: Long): Boolean {
        return cache[id]?.status == ProfileStatus.DEVELOPER
    }

    fun getStatus(id: Long): ProfileStatus? {
        return cache[id]?.status
    }

    fun getNumber(id: Long): Int? {
        return cache[id]?.number
    }

    fun canChangeBadge(id: Long): Boolean {
        return cache[id]?.canChangeBadge == true || isDeveloper(id)
    }

    fun canUseStyle(id: Long): Boolean {
        val info = cache[id] ?: return false
        return info.status != ProfileStatus.DEFAULT && info.canChangeStyle
    }

    fun isStyleDenied(id: Long): Boolean {
        val info = cache[id] ?: return false
        return info.status != ProfileStatus.DEFAULT && !info.canChangeStyle
    }

    fun getNameColor(id: Long): PeerColorDTO? = cache[id]?.nameColor

    fun getProfileColor(id: Long): PeerColorDTO? = cache[id]?.profileColor

    fun cachedIds(): List<Long> = cache.keys.toList()

    suspend fun updateLocalColor(id: Long, forProfile: Boolean, color: PeerColorDTO?) {
        cache.computeIfPresent(id) { _, info ->
            if (forProfile) info.copy(profileColor = color) else info.copy(nameColor = color)
        }
        if (forProfile) profileDao.updateProfileColor(id, color) else profileDao.updateNameColor(id, color)
    }

    suspend fun updateLocalBadge(id: Long, badge: BadgeDTO?) {
        cache.computeIfPresent(id) { _, info ->
            info.copy(badge = badge)
        }
        profileDao.updateBadge(id, badge)
    }

    suspend fun loadToCache() {
        val profiles = profileDao.getAll()
        for (profile in profiles) {
            cache.putIfAbsent(profile.id, profile.toBadgeInfo())
        }
    }

    fun applySync(idsToDelete: List<Long>, profilesToInsert: List<ProfileDTO>) {
        for (id in idsToDelete) {
            cache.remove(id)
        }
        for (profile in profilesToInsert) {
            cache[profile.id] = profile.toBadgeInfo()
        }
    }

    private fun ProfileDTO.toBadgeInfo() = BadgeInfo(badge, status, canChangeBadge == true, number, nameColor, profileColor, canChangeStyle == true)

    fun invalidateCache() {
        cache.clear()
    }
}