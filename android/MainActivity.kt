import android.content.ClipData
import android.content.Intent
import android.util.Base64
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.core.content.FileProvider
import java.io.File

class MainActivity : TauriActivity() {
  override fun onWebViewCreate(webView: WebView) {
    super.onWebViewCreate(webView)
    webView.addJavascriptInterface(ShareBridge(this), "UsahaShare")
  }
}

class ShareBridge(private val activity: MainActivity) {
  @JavascriptInterface
  fun share(base64: String, text: String): Boolean = try {
    val file = File(activity.cacheDir, "pesanan-qris.png")
    file.writeBytes(Base64.decode(base64, Base64.DEFAULT))
    val uri = FileProvider.getUriForFile(activity, activity.packageName + ".fileprovider", file)
    val send = Intent(Intent.ACTION_SEND).apply {
      type = "image/png"
      putExtra(Intent.EXTRA_STREAM, uri)
      putExtra(Intent.EXTRA_TEXT, text)
      clipData = ClipData.newRawUri("qris", uri)
      addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    }
    activity.runOnUiThread { activity.startActivity(Intent.createChooser(send, "Bagikan pesanan")) }
    true
  } catch (e: Exception) {
    false
  }
}
