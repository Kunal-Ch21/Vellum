package com.kcstudio.vellum;

/** PDF layout uses CSS pixels; Android View measurement uses physical pixels. */
final class PdfViewport {
 static final int CSS_WIDTH = 720;
 static int pixels(double cssPixels, float density) {
  return Math.max(1, (int)Math.round(cssPixels * density));
 }
 static int width(float density) { return pixels(CSS_WIDTH, density); }
 private PdfViewport() {}
}
