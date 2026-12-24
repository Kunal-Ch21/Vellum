/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
package com.kcstudio.vellum;

import java.io.IOException;
import java.util.Locale;

/** Keep SAF display names compatible with each Android device's MIME mappings. */
final class VellumDocumentTypes {
    static String extension(String name) {
        int dot = name.lastIndexOf('.');
        return dot < 0 ? "" : name.substring(dot + 1).toLowerCase(Locale.ROOT);
    }

    static String forFile(String name, String registeredMime) {
        // Some Android versions map .bak to application/x-trash; others do not.
        // Match the device's map rather than guessing JSON or octet-stream for all backups.
        if (registeredMime != null && !registeredMime.isEmpty()) return registeredMime;
        if (extension(name).equals("nlm")) return "application/vnd.vellum.note";
        return "application/octet-stream";
    }

    static void requireExactName(String requested, String actual) throws IOException {
        if (!requested.equals(actual)) {
            throw new IOException("Create file: the storage provider renamed '" + requested
                + "' to '" + actual + "'. Vellum needs exact filenames. Choose a local Documents subfolder. Existing notes were not renamed.");
        }
    }
}
