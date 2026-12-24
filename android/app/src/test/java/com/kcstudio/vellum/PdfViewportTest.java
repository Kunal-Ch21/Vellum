package com.kcstudio.vellum;
import org.junit.Test;
import static org.junit.Assert.*;

public class PdfViewportTest {
 @Test public void documentFillsSamePdfWidthAtEveryPhoneDensity() {
  for(float density: new float[]{1f,1.5f,2f,2.625f,2.75f,3f,3.5f,4f}) {
   int physicalWidth=PdfViewport.width(density);
   double nativePerCss=(double)physicalWidth/PdfViewport.CSS_WIDTH;
   double pdfScale=523.0/PdfViewport.CSS_WIDTH;
   assertEquals(720*density,physicalWidth,.51);
   // Native WebView draw => PDF points, independent of phone density.
   assertEquals(523, physicalWidth*(pdfScale/nativePerCss),.001);
   assertEquals(720, physicalWidth/density,.51);
  }
 }
 @Test public void highDensityViewportIsBoundedToOnePageNotWholeDocument() {
  double maxCssHeight=770/(523.0/PdfViewport.CSS_WIDTH);
  for(float density: new float[]{1f,2f,3f,4f}) {
   int height=PdfViewport.pixels(maxCssHeight,density)+4;
   assertTrue(height<4300);
   assertTrue(height>=maxCssHeight*density);
  }
 }
}
