package com.speechapp.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import okhttp3.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.File;
import java.io.IOException;
import java.util.concurrent.TimeUnit;

@Service
public class AssemblyAIService {

    @Value("${assemblyai.api.key}")
    private String apiKey;

    private static final String UPLOAD_URL = "https://api.assemblyai.com/v2/upload";
    private static final String TRANSCRIPT_URL = "https://api.assemblyai.com/v2/transcript";

    private final OkHttpClient client = new OkHttpClient.Builder()
            .connectTimeout(30, TimeUnit.SECONDS)
            .readTimeout(60, TimeUnit.SECONDS)
            .writeTimeout(60, TimeUnit.SECONDS)
            .build();

    private final ObjectMapper objectMapper = new ObjectMapper();

    /**
     * Upload audio file to AssemblyAI and return the upload URL
     */
    public String uploadAudio(File audioFile) throws IOException {
        RequestBody fileBody = RequestBody.create(audioFile, MediaType.parse("audio/*"));

        Request request = new Request.Builder()
                .url(UPLOAD_URL)
                .header("Authorization", apiKey)
                .post(fileBody)
                .build();

        try (Response response = client.newCall(request).execute()) {
            if (!response.isSuccessful()) {
                throw new IOException("Upload failed: " + response.code());
            }
            String responseBody = response.body().string();
            JsonNode jsonNode = objectMapper.readTree(responseBody);
            return jsonNode.get("upload_url").asText();
        }
    }

    /**
     * Submit transcription request and return transcription ID
     */
    public String submitTranscription(String audioUrl, String languageCode) throws IOException {
        String requestBody = objectMapper.writeValueAsString(new java.util.HashMap<String, Object>() {{
            put("audio_url", audioUrl);
            if (languageCode != null && !languageCode.isEmpty()) {
                put("language_code", languageCode);
            }
            put("punctuate", true);
            put("format_text", true);
        }});

        RequestBody body = RequestBody.create(requestBody, MediaType.parse("application/json"));

        Request request = new Request.Builder()
                .url(TRANSCRIPT_URL)
                .header("Authorization", apiKey)
                .header("Content-Type", "application/json")
                .post(body)
                .build();

        try (Response response = client.newCall(request).execute()) {
            if (!response.isSuccessful()) {
                throw new IOException("Transcription submission failed: " + response.code());
            }
            String responseBody = response.body().string();
            JsonNode jsonNode = objectMapper.readTree(responseBody);
            return jsonNode.get("id").asText();
        }
    }

    /**
     * Poll transcription status and return result
     */
    public TranscriptionResult pollTranscription(String transcriptionId) throws IOException, InterruptedException {
        String url = TRANSCRIPT_URL + "/" + transcriptionId;

        for (int i = 0; i < 60; i++) { // poll up to 60 times (5 min)
            Request request = new Request.Builder()
                    .url(url)
                    .header("Authorization", apiKey)
                    .get()
                    .build();

            try (Response response = client.newCall(request).execute()) {
                String responseBody = response.body().string();
                JsonNode jsonNode = objectMapper.readTree(responseBody);
                String status = jsonNode.get("status").asText();

                if ("completed".equals(status)) {
                    String text = jsonNode.get("text").asText();
                    double confidence = jsonNode.has("confidence") ? jsonNode.get("confidence").asDouble() : 0.0;
                    return new TranscriptionResult(status, text, confidence);
                } else if ("error".equals(status)) {
                    String error = jsonNode.has("error") ? jsonNode.get("error").asText() : "Unknown error";
                    return new TranscriptionResult("error", error, 0.0);
                }
            }
            Thread.sleep(5000); // wait 5 seconds between polls
        }
        return new TranscriptionResult("error", "Transcription timed out", 0.0);
    }

    public record TranscriptionResult(String status, String text, double confidence) {}
}
