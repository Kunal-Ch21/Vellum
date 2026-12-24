package com.kcstudio.vellum;

import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** API keys are encrypted with the Android Keystore. A key goes back to the page only when its owner asks to see it. */
@CapacitorPlugin(name = "VellumAi")
public class VellumAiPlugin extends Plugin {
    private static final String ALIAS = "vellum-ai";
    private final ExecutorService io = Executors.newSingleThreadExecutor();

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences("vellum_ai", Context.MODE_PRIVATE);
    }

    private SecretKey secret() throws Exception {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        if (store.containsAlias(ALIAS)) return (SecretKey) store.getKey(ALIAS, null);
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .build());
        return generator.generateKey();
    }

    private static String allowed(String value) throws Exception {
        URL url = new URL(value);
        boolean local = "localhost".equals(url.getHost()) || "127.0.0.1".equals(url.getHost());
        if (url.getUserInfo() != null || !("https".equals(url.getProtocol()) || ("http".equals(url.getProtocol()) && local)))
            throw new Exception("That API address is not allowed.");
        return value.replaceAll("/+$", "");
    }

    @PluginMethod
    public void copy(PluginCall call) {
        String text = call.getString("text", "");
        getActivity().runOnUiThread(() -> {
            try {
                ClipboardManager board = (ClipboardManager) getContext().getSystemService(Context.CLIPBOARD_SERVICE);
                board.setPrimaryClip(ClipData.newPlainText("Vellum", text));
                call.resolve();
            } catch (Exception error) {
                call.reject("Could not copy. The text may be too large.");
            }
        });
    }

    /** The copied image (as a data URL) or text. */
    @PluginMethod
    public void readClipboard(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            try {
                ClipboardManager board = (ClipboardManager) getContext().getSystemService(Context.CLIPBOARD_SERVICE);
                ClipData data = board.getPrimaryClip();
                com.getcapacitor.JSObject result = new com.getcapacitor.JSObject();
                if (data != null && data.getItemCount() > 0) {
                    android.net.Uri uri = data.getItemAt(0).getUri();
                    String type = uri == null ? null : getContext().getContentResolver().getType(uri);
                    if (type != null && type.startsWith("image/")) {
                        try (java.io.InputStream in = getContext().getContentResolver().openInputStream(uri)) {
                            java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
                            byte[] part = new byte[8192];
                            for (int n; (n = in.read(part)) > 0; ) {
                                out.write(part, 0, n);
                                if (out.size() > 20 * 1024 * 1024) throw new Exception("too large");
                            }
                            result.put("image", "data:" + type + ";base64," + android.util.Base64.encodeToString(out.toByteArray(), android.util.Base64.NO_WRAP));
                        }
                    } else {
                        CharSequence text = data.getItemAt(0).coerceToText(getContext());
                        result.put("text", text == null ? "" : text.toString());
                    }
                }
                call.resolve(result);
            } catch (Exception error) {
                call.reject("Could not read the clipboard.");
            }
        });
    }

    @PluginMethod
    public void saveKey(PluginCall call) {
        try {
            String id = call.getString("id", "");
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, secret());
            byte[] sealed = cipher.doFinal(call.getString("key", "").getBytes(StandardCharsets.UTF_8));
            prefs().edit()
                    .putString(id + ".base", allowed(call.getString("baseUrl", "")))
                    .putString(id + ".iv", Base64.encodeToString(cipher.getIV(), Base64.NO_WRAP))
                    .putString(id + ".key", Base64.encodeToString(sealed, Base64.NO_WRAP))
                    .apply();
            call.resolve();
        } catch (Exception error) {
            call.reject(error.getMessage());
        }
    }

    private String open(String id) throws Exception {
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, secret(),
                new GCMParameterSpec(128, Base64.decode(prefs().getString(id + ".iv", ""), Base64.NO_WRAP)));
        byte[] key = cipher.doFinal(Base64.decode(prefs().getString(id + ".key", ""), Base64.NO_WRAP));
        return new String(key, StandardCharsets.UTF_8);
    }

    @PluginMethod
    public void revealKey(PluginCall call) {
        try {
            String id = call.getString("id", "");
            JSObject result = new JSObject();
            result.put("key", prefs().contains(id + ".key") ? open(id) : "");
            call.resolve(result);
        } catch (Exception error) {
            call.reject(error.getMessage());
        }
    }

    @PluginMethod
    public void removeKey(PluginCall call) {
        String id = call.getString("id", "");
        prefs().edit().remove(id + ".base").remove(id + ".iv").remove(id + ".key").apply();
        call.resolve();
    }

    /** Brave picture search with the saved key. Strict safe search cannot be turned off. */
    @PluginMethod
    public void imageSearch(PluginCall call) {
        io.execute(() -> {
            HttpURLConnection connection = null;
            try {
                int count = Math.min(30, Math.max(1, call.getInt("count", 6)));
                String query = java.net.URLEncoder.encode(call.getString("query", ""), "UTF-8");
                connection = (HttpURLConnection) new URL(
                        "https://api.search.brave.com/res/v1/images/search?safesearch=strict&count=" + count + "&q=" + query).openConnection();
                connection.setInstanceFollowRedirects(false);
                connection.setConnectTimeout(15000);
                connection.setReadTimeout(20000);
                connection.setRequestProperty("X-Subscription-Token", open("image-search"));
                int status = connection.getResponseCode();
                ByteArrayOutputStream bytes = new ByteArrayOutputStream();
                try (InputStream in = status < 400 ? connection.getInputStream() : connection.getErrorStream()) {
                    byte[] buffer = new byte[8192];
                    int n;
                    while (in != null && bytes.size() < 500000 && (n = in.read(buffer)) > 0) bytes.write(buffer, 0, n);
                }
                JSObject result = new JSObject();
                result.put("status", status);
                result.put("body", bytes.toString("UTF-8"));
                call.resolve(result);
            } catch (Exception error) {
                call.reject("Could not search for pictures: " + error.getMessage());
            } finally {
                if (connection != null) connection.disconnect();
            }
        });
    }

    @PluginMethod
    public void chat(PluginCall call) {
        io.execute(() -> {
            HttpURLConnection connection = null;
            try {
                String id = call.getString("id", "");
                String base = allowed(call.getString("baseUrl", ""));
                String saved = prefs().getString(id + ".base", null);
                if (saved != null && !saved.equals(base)) throw new Exception("The address changed. Enter the key again.");
                connection = (HttpURLConnection) new URL(base + "/chat/completions").openConnection();
                connection.setInstanceFollowRedirects(false);
                connection.setConnectTimeout(20000);
                connection.setReadTimeout(90000);
                connection.setRequestMethod("POST");
                connection.setRequestProperty("Content-Type", "application/json");
                if (saved != null) {
                    connection.setRequestProperty("Authorization", "Bearer " + open(id));
                }
                connection.setDoOutput(true);
                try (OutputStream out = connection.getOutputStream()) {
                    out.write(call.getString("body", "").getBytes(StandardCharsets.UTF_8));
                }
                int status = connection.getResponseCode();
                ByteArrayOutputStream bytes = new ByteArrayOutputStream();
                try (InputStream in = status < 400 ? connection.getInputStream() : connection.getErrorStream()) {
                    byte[] buffer = new byte[8192];
                    int n;
                    while (in != null && bytes.size() < 500000 && (n = in.read(buffer)) > 0) bytes.write(buffer, 0, n);
                }
                JSObject result = new JSObject();
                result.put("status", status);
                result.put("body", bytes.toString("UTF-8"));
                call.resolve(result);
            } catch (Exception error) {
                call.reject("Could not reach the API: " + error.getMessage());
            } finally {
                if (connection != null) connection.disconnect();
            }
        });
    }
}
