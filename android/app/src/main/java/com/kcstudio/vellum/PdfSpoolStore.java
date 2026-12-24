/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
package com.kcstudio.vellum;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

/** Private file-backed transfer. No user paths or whole-document byte arrays. */
final class PdfSpoolStore {
    static final int CHUNK_BYTES = 192 * 1024;
    static final long MAX_BYTES = 64L * 1024 * 1024;
    private final File directory;
    private final Map<String, Long> expected = new HashMap<>();

    PdfSpoolStore(File cache) throws IOException {
        directory = new File(cache, "pdf-spool");
        if (!directory.isDirectory() && !directory.mkdirs()) throw new IOException("PDF cache unavailable");
        File[] stale = directory.listFiles();
        if (stale != null) for (File file : stale)
            if (file.getName().endsWith(".pdf") && file.lastModified() < System.currentTimeMillis() - 86400000L) file.delete();
    }
    synchronized String create(long size) throws IOException {
        if (size < 0 || size > MAX_BYTES) throw new IOException("PDF exceeds the mobile size limit");
        String token = UUID.randomUUID().toString();
        if (!file(token).createNewFile()) throw new IOException("PDF cache could not be created");
        if (size > 0) expected.put(token, size);
        return token;
    }
    File file(String token) throws IOException {
        if (token == null || !token.matches("[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}")) throw new IOException("Invalid PDF token");
        return new File(directory, token + ".pdf");
    }
    synchronized long append(String token, long offset, byte[] bytes) throws IOException {
        File file = file(token);
        Long size = expected.get(token);
        if (size == null || !file.isFile() || offset != file.length() || bytes.length == 0 || bytes.length > CHUNK_BYTES || offset + bytes.length > size)
            throw new IOException("PDF chunks arrived out of order or exceeded their size");
        try (OutputStream out = new FileOutputStream(file, true)) { out.write(bytes); }
        return file.length();
    }
    byte[] read(String token, long offset, int length) throws IOException {
        File file = file(token);
        if (!file.isFile() || offset < 0 || length < 1 || length > CHUNK_BYTES || offset + length > file.length()) throw new IOException("Invalid PDF chunk");
        byte[] bytes = new byte[length];
        try (RandomAccessFile in = new RandomAccessFile(file, "r")) { in.seek(offset); in.readFully(bytes); }
        return bytes;
    }
    synchronized void seal(String token, long size) throws IOException {
        File file = file(token);
        Long planned = expected.get(token);
        if ((planned != null && planned != size) || file.length() != size || size < 5 || size > MAX_BYTES) throw new IOException("PDF preparation is incomplete");
        try (InputStream in = new FileInputStream(file)) {
            byte[] header = new byte[5];
            if (in.read(header) != 5 || !"%PDF-".equals(new String(header, StandardCharsets.US_ASCII))) throw new IOException("Invalid PDF file");
        }
        try (RandomAccessFile out = new RandomAccessFile(file,"rw")) { out.getFD().sync(); }
        expected.remove(token);
    }
    synchronized void release(String token) throws IOException { expected.remove(token); file(token).delete(); }
    static void copy(File file, OutputStream destination) throws IOException {
        if (destination == null) throw new IOException("No PDF destination stream");
        try (InputStream in = new BufferedInputStream(new FileInputStream(file))) {
            byte[] buffer = new byte[32768]; int count;
            while ((count = in.read(buffer)) != -1) destination.write(buffer, 0, count);
        }
        destination.flush();
    }
}
