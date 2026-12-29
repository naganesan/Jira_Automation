package com.jiraautomation.openaiassistant

import android.os.Bundle
import android.view.inputmethod.EditorInfo
import androidx.appcompat.app.AppCompatActivity
import androidx.lifecycle.lifecycleScope
import androidx.recyclerview.widget.LinearLayoutManager
import com.jiraautomation.openaiassistant.databinding.ActivityMainBinding
import kotlinx.coroutines.launch

class MainActivity : AppCompatActivity() {

    private lateinit var binding: ActivityMainBinding
    private val adapter = ChatAdapter()
    private val repository = OpenAiRepository()
    private val messages = mutableListOf(
        ChatMessage("Hi! I'm connected to OpenAI through your Mac backend.", isUser = false)
    )

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)

        binding.chatRecycler.layoutManager = LinearLayoutManager(this).apply {
            stackFromEnd = true
        }
        binding.chatRecycler.adapter = adapter
        adapter.submit(messages)

        binding.sendButton.setOnClickListener { sendMessage() }
        binding.messageInput.setOnEditorActionListener { _, actionId, _ ->
            if (actionId == EditorInfo.IME_ACTION_SEND) {
                sendMessage()
                true
            } else {
                false
            }
        }

        checkBackend()
    }

    private fun checkBackend() {
        lifecycleScope.launch {
            val online = repository.checkHealth()
            binding.statusText.text = if (online) {
                getString(R.string.backend_online)
            } else {
                getString(R.string.backend_offline)
            }
        }
    }

    private fun sendMessage() {
        val text = binding.messageInput.text?.toString()?.trim().orEmpty()
        if (text.isEmpty()) return

        binding.messageInput.text?.clear()
        binding.sendButton.isEnabled = false

        addMessage(ChatMessage(text, isUser = true))

        lifecycleScope.launch {
            val result = repository.sendMessage(text)
            result.fold(
                onSuccess = { reply ->
                    addMessage(ChatMessage(reply, isUser = false))
                },
                onFailure = { error ->
                    addMessage(
                        ChatMessage(
                            "Error: ${error.message}\n\nStart backend on Mac:\ncd openai-android-assistant/backend && npm run dev",
                            isUser = false
                        )
                    )
                }
            )
            binding.sendButton.isEnabled = true
            checkBackend()
        }
    }

    private fun addMessage(message: ChatMessage) {
        messages.add(message)
        adapter.add(message)
        binding.chatRecycler.scrollToPosition(messages.lastIndex)
    }
}
