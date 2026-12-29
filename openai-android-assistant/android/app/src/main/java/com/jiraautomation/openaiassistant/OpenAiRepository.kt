package com.jiraautomation.openaiassistant

import com.jiraautomation.openaiassistant.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.logging.HttpLoggingInterceptor
import org.json.JSONObject
import java.util.concurrent.TimeUnit

class OpenAiRepository {

    private val client = OkHttpClient.Builder()
        .connectTimeout(30, TimeUnit.SECONDS)
        .readTimeout(60, TimeUnit.SECONDS)
        .addInterceptor(
            HttpLoggingInterceptor().apply {
                level = HttpLoggingInterceptor.Level.BASIC
            }
        )
        .build()

    private val jsonMediaType = "application/json".toMediaType()

    suspend fun checkHealth(): Boolean = withContext(Dispatchers.IO) {
        val request = Request.Builder()
            .url("${BuildConfig.API_BASE_URL}api/health")
            .get()
            .build()

        runCatching {
            client.newCall(request).execute().use { it.isSuccessful }
        }.getOrDefault(false)
    }

    suspend fun sendMessage(message: String): Result<String> = withContext(Dispatchers.IO) {
        runCatching {
            val body = JSONObject().put("message", message).toString()
                .toRequestBody(jsonMediaType)

            val request = Request.Builder()
                .url("${BuildConfig.API_BASE_URL}api/chat")
                .post(body)
                .build()

            client.newCall(request).execute().use { response ->
                val text = response.body?.string().orEmpty()
                val json = JSONObject(text)

                if (!response.isSuccessful) {
                    throw Exception(json.optString("error", "Request failed"))
                }

                json.getString("reply")
            }
        }
    }
}
