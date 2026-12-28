# Sunum Stüdyo

React ve TypeScript tabanlı, tarayıcıda çalışan bir sunum düzenleyicisi.

## Özellikler

- Slayt ekleme, çoğaltma, silme ve sürükleyerek sıralama
- Metin, şekil, tablo ve sütun grafik nesneleri
- Düzenlenebilir dikdörtgen, oval, üçgen, baklava, ok, yıldız ve kalp şekilleri; yerleşik ikonlar
- Şekillerde renk, şeffaf dolgu ve kenarlık; ikonlarda renk ve boyut ayarları
- Tuvalde nesne taşıma ve boyutlandırma
- Seçili nesneyi görünür silme düğmesiyle veya Delete/Backspace ile kaldırma
- Nesneye çift tıklayarak metin, tablo hücresi ve grafik verilerini düzenleme
- Tablo ve grafiklere düzenlenebilir, isteğe bağlı başlık ekleme
- Tablo ve grafik başlıklarında hizalama, yazı tipi, boyut ve renk ayarları
- Tablo ve grafiklerde şeffaf arka plan, renk, kenarlık ve ayarlanabilir köşe yuvarlaklığı; grafik türüne özel ölçü ayarları
- Birden çok nesneyi gruplama, birlikte taşıma ve tek animasyonla gösterme; grubu çözme
- Geri al/yinele ve tarayıcıda otomatik kayıt
- Sunum adını düzenleme ve sunumu JSON olarak içe/dışa aktarma
- Slaytlar panelindeki **Şablonlar** düğmesinden düzenlenebilir örnek sunumları önizleme ve açma
- Tam ekran sunum modu ve klavye ile slayt gezinmesi
- Slayt başına solma, sağdan/soldan kayma ve yakınlaşma geçişleri; ayarlanabilir geçiş süresi
- Tek HTML dosyası olarak animasyonlu sunum çıktısı
- Yazdırma penceresi üzerinden PDF çıktısı
- Metin, şekil, tablo ve sütun grafikler için animasyon seçimi

Animasyon tanımları `src/animations` altında tutulur. Tanımlar, kaynak Animasyon Stüdyo'daki animasyon registry'sinden taşınmıştır; sunum modunda ve HTML çıktısında aynı animasyon değerlendirme verisi kullanılır. Slayt geçişleri her slayt için ayrıca seçilir ve sunum modunda ve HTML çıktısında oynatılır. Eski sunum JSON'larındaki animasyon adları içe aktarım sırasında yeni kimliklere dönüştürülür.

Kurumsal strateji, eğitim, ürün tanıtımı, yaratıcı portfolyo, veri ve analitik, sürdürülebilirlik, akademik araştırma ve etkinlik sunumları arasından seçim yapabilirsiniz. Galeride **Tüm slaytları önizle** ile sunumu açmadan bütün slaytları inceleyin.

Araç çubuğundan **Şekil** veya **İkon** ekleyin. Seçili nesnenin türünü, ikonunu ve görünümünü sağdaki **Tasarım** panelinden değiştirebilirsiniz. Yeni şekil ve ikonlar küçük slayt görünümünde, sunumda ve HTML/PDF çıktılarında da gösterilir.

Nesneleri **Shift** veya **Ctrl** tuşuyla seçip **Grupla** düğmesine basın. Grubu taşıyabilir ve **Animasyon** sekmesinden tek bir giriş efekti seçebilirsiniz. **Grubu çöz**, nesnelerin önceki animasyonlarını geri getirir. Gruplar iç içe oluşturulamaz ve grup boyutunu değiştirmek için önce grup çözülmelidir.

Şablon açmak, onayınızdan sonra mevcut sunumun ve geri alma geçmişinin yerini alır. Saklamak istediğiniz sunumu önce JSON olarak indirin. Şablonlardaki metinler ve veriler örnektir; slaytlar normal nesneler gibi düzenlenebilir.

## Geliştirme

```bash
npm install
npm run dev
```

## Kontroller

```bash
npm run lint
npm run build
```
