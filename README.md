# Sunum Stüdyo

React ve TypeScript tabanlı, tarayıcıda çalışan bir sunum düzenleyicisi.

## Özellikler

- Slayt ekleme, çoğaltma, silme ve sürükleyerek sıralama
- Metin, şekil, tablo ve sütun grafik nesneleri
- Tuvalde nesne taşıma ve boyutlandırma
- Seçili nesneyi görünür silme düğmesiyle veya Delete/Backspace ile kaldırma
- Nesneye çift tıklayarak metin, tablo hücresi ve grafik verilerini düzenleme
- Geri al/yinele ve tarayıcıda otomatik kayıt
- Sunum adını düzenleme ve sunumu JSON olarak içe/dışa aktarma
- Tam ekran sunum modu ve klavye ile slayt gezinmesi
- Slayt başına solma, sağdan/soldan kayma ve yakınlaşma geçişleri; ayarlanabilir geçiş süresi
- Tek HTML dosyası olarak animasyonlu sunum çıktısı
- Yazdırma penceresi üzerinden PDF çıktısı
- Metin, şekil, tablo ve sütun grafikler için animasyon seçimi

Animasyon tanımları `src/animations` altında tutulur. Tanımlar, kaynak Animasyon Stüdyo'daki animasyon registry'sinden taşınmıştır; sunum modunda ve HTML çıktısında aynı animasyon değerlendirme verisi kullanılır. Slayt geçişleri her slayt için ayrıca seçilir ve sunum modunda ve HTML çıktısında oynatılır. Eski sunum JSON'larındaki animasyon adları içe aktarım sırasında yeni kimliklere dönüştürülür.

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
