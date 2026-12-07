/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
package com.kcstudio.vellum;
import android.content.Context;
import android.print.PrintManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
@CapacitorPlugin(name="VellumPrint")
public class VellumPrintPlugin extends Plugin {
    @PluginMethod public void print(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            try {
                PrintManager manager=(PrintManager)getActivity().getSystemService(Context.PRINT_SERVICE);
                manager.print("Vellum note",getBridge().getWebView().createPrintDocumentAdapter("Vellum note"),null);
                call.resolve(new JSObject());
            } catch(Exception error) { call.reject("Printing could not be started",error); }
        });
    }
}
