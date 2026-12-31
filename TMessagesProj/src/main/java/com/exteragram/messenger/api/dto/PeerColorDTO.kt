package com.exteragram.messenger.api.dto


import com.google.gson.annotations.SerializedName

data class PeerColorDTO(
    @SerializedName("color")
    val color: Int?,
    @SerializedName("backgroundEmojiId")
    val backgroundEmojiId: Long?
)
