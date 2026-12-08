# Cengizhan Demir.

Source: https://cengizhandemiir.github.io/tr/

[heybooster](https://www.heybooster.ai/)’da yazılım mühendisiyim. Pazarlamacıların sorularını canlı reklam hesaplarından yanıtlayan LLM ajanını, arkasındaki veri hatlarını ve rakip reklamlarını toplayan tarayıcıyı geliştiriyorum. Sonra ajanı kendi yaptığım sayımlarla kontrol ediyorum.

1. Kot atölyesi
2. Mekatronik
3. QA
4. Python backend
5. LLM ajanları

[Yazıları oku →](https://cengizhandemiir.github.io/work/) · [Hakkımda](https://cengizhandemiir.github.io/tr/hakkimda/)

- **[Atölye](https://cengizhandemiir.github.io/tr/hakkimda/)** (2017–22): Mekatronik okurken bir kot yıkama atölyesi işlettim; yanında CNC atölyeleri ve üniversitenin elektrikli araç takımı.
- **[Test tezgâhı](https://cengizhandemiir.github.io/cv/)** (2023–24): QA mühendisi: Playwright ve Selenium ile uçtan uca test takımları. Mutlu yola asla güvenme.
- **[Sunucu odası](https://cengizhandemiir.github.io/work/)** (2023–bugün): Python servisleri, reklam platformu API’leri üzerinde zamanlanmış veri hatları, gece çalışan bir tarayıcı.
- **[Ajan konsolu](#trace)** (bugün): Canlı reklam hesapları üzerinde soru yanıtlayan, bağımsız bir sayımla kontrol edilen bir LLM ajanı.

## Önce ve sonra ölçüldü.

Her yazı üretimdeki bir sayıyla başlar, değişiklikten sonra aynı sayıyla biter. Yazılar İngilizce.

- [Dört dakikalık turda kaybolmayan cevaplar](https://cengizhandemiir.github.io/work/long-turns/): 269 sn’de kayıp → kaydediliyor (Kas 2026)
- [300 ms’de rapor araması](https://cengizhandemiir.github.io/work/report-search/): 10,1 sn → 298 ms (Kas 2026)
- [Hesapla birebir tutan ajan cevapları](https://cengizhandemiir.github.io/work/google-ads-ground-truth/): %15 hatalı → %8 (Kas 2026)
- [Oynayan rakip video reklamları](https://cengizhandemiir.github.io/work/competitor-video/): %53 bozuk → 130/130 oynuyor (Kas 2026)
- [Meta raporları: dakikalardan saniyelere](https://cengizhandemiir.github.io/work/meta-reports/): 226 sn → 29 sn (Eki 2026)
- [Modeli ölçerek seçmek](https://cengizhandemiir.github.io/work/choosing-the-model/): 2/5 → 5/5 (Eki 2026)

[Tüm yazılar →](https://cengizhandemiir.github.io/work/)

## Bir soru, on iki adım.

Pazarlamacının sorusuyla cevap arasında olanlar: ajan plan yapıp sorgu yazar, API sorguyu reddeder, modelin altındaki bir yeniden deneme düzeltir ve sayı kontrol edilir.

**Geçen hafta harcama yapıp hiç dönüşüm getirmeyen aktif kampanyalar hangileri?**

- 0,0 sn · Sen → Ajan: Geçen hafta harcama yapıp hiç dönüşüm getirmeyen aktif kampanyalar hangileri?
- 0,6 sn · Ajan: “Aktif”, her seviyede etkin demek. Son 7 günün maliyet ve dönüşümleri gerekiyor.
- 1,3 sn · Ajan → Araçlar: `SELECT campaign.name, metrics.cost_micros, metrics.conversions FROM campaign WHERE … DURING LAST_7_DAYS`
- 1,5 sn · Araçlar → Reklam API: Sorgu reklam platformuna modelin yazdığı gibi gider.
- 3,2 sn · Reklam API → Araçlar: Request contains an invalid argument: WHERE’deki bir alan “must be present in SELECT clause”.
- 3,4 sn · Araçlar: Modelin altında bir yeniden deneme: hatada geçen alan SELECT’e eklenir, başka hiçbir şey değişmez.
- 3,6 sn · Araçlar → Reklam API: Aynı sorgu bir kez daha gönderilir.
- 5,5 sn · Reklam API → Araçlar: 6 satır. rowCount API’den gelir ve LIMIT’ten etkilenmez.
- 5,7 sn · Araçlar → Ajan: Maliyeti olan ve dönüşümü sıfır 6 kampanya.
- 6,2 sn · Ajan → Kontrol: Aynı filtre, sayfalanarak ve modelin dışında sayılır.
- 7,9 sn · Kontrol → Ajan: 6’da 6 tutuyor; isimler ve harcama dahil.
- 8,5 sn · Ajan → Sen: Harcama ve tıklamalarıyla altı kampanya. Sayı modelin saydığı değil, rowCount’tan alınan.

*Temsilî bir çalışma, bir tekrar oynatmadan yeniden kuruldu. İsimler gizli, süreler örnek amaçlı. Kontrol şeridi, bir değişiklik yayına çıkmadan önce çalıştırdığım tekrar oynatma düzeneği; her turun bir adımı değil.*

## Kot atölyesinden ajanlara.

Mekatronik okurken bir kot yıkama atölyesi işlettim. CNC atölyeleri ve üniversitenin elektrikli araç takımından sonra yazılıma QA üzerinden geldim; işim bir şeylerin nerede kırıldığını bulmaktı. Bugün bir LLM ajanı geliştiriyorum ve cevaplarına test sonuçlarına davrandığım gibi davranıyorum: kendi saydığım bir şeyle karşılaştırıyorum.

[Uzun hikâye →](https://cengizhandemiir.github.io/tr/hakkimda/)

## Kısa notlar, her biri tek bir hata.

- 26 Kas 2026: [Python’s casefold and the Turkish İ](https://cengizhandemiir.github.io/notes/turkish-dotted-i/) EN
- 25 Kas 2026: [curl does not send Sec-Fetch headers](https://cengizhandemiir.github.io/notes/curl-sec-fetch/) EN
- 24 Kas 2026: [A Google refresh token refreshes only with the client that issued it](https://cengizhandemiir.github.io/notes/refresh-token-client/) EN
- 17 Kas 2026: [Elasticsearch ignored our gzip](https://cengizhandemiir.github.io/notes/elasticsearch-gzip/) EN
- 17 Kas 2026: [Türkçe karakterler ve ensure_ascii](https://cengizhandemiir.github.io/notes/ensure-ascii/)
- 17 Kas 2026: [`tool_choice: none` is not an answer](https://cengizhandemiir.github.io/notes/tool-choice-none/) EN

[Tüm notlar →](https://cengizhandemiir.github.io/notes/)
