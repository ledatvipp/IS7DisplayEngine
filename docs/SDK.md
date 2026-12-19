# CLI and SDK

CLI dùng cùng Java `engine-core` với plugin. Không có parser riêng nên Studio và runtime không thể lệch schema ở phần core.

```powershell
.\gradlew.bat :engine-tools:installDist
.\engine-tools\build\install\engine-tools\bin\engine-tools.bat validate assets\archives\emberfox.ldpet
.\engine-tools\build\install\engine-tools\bin\engine-tools.bat inspect assets\archives\emberfox.ldpet
.\engine-tools\build\install\engine-tools\bin\engine-tools.bat pack assets\models\emberfox.json assets\archives\emberfox.ldpet
```

`pack` tạo archive deterministic theo thứ tự entry. `validate` kiểm tra archive hoặc JSON nguồn. SDK operations mở rộng sẽ dùng chính các lệnh atomic này, không nhúng shell/script trong asset.
