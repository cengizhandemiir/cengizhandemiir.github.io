# Kodlama ajanlarıyla nasıl çalışıyorum

Source: https://cengizhandemiir.github.io/tr/yapay-zeka/

Heybooster’daki kodumun büyük kısmını artık bir kodlama ajanı yazıyor. Bu sayfa bunu nasıl dürüst tuttuğumu anlatıyor: neyi devrediyorum, dönen işi nasıl kontrol ediyorum, neyi kendimde tutuyorum.

## Önce brif

Ajan kendisine söyleneni yapar, o yüzden başlamadan önce yazarım. Canlıdaki her içgörü tanımının salt okunur denetimi için brif 317 satır tuttu: zaten bildiğim 57 hata kalıbı, her çağrıyı salt okunur tutan kurallar ve bir API 429 döndüğünde nasıl geri çekileceği. Her brif neyin zaten elendiğini ve “bitti”nin ne demek olduğunu söyler.

Uzun işler bir devir dosyasıyla biter: alınan kararlar, veride bulunan gerçekler ve açık kalan dallar. Sonraki oturum sıfırdan değil, o dosyadan başlar.

## Her ajana tek soru

Denetim, aynı anda ikiden altıya kadar ajanla turlar halinde koştu. Her birinin kendi test hesapları vardı, böylece API kotaları hiç çakışmadı. Ham çıktıyı sonra üç ajan sırayla ele aldı: biri bulguları çıkardı, biri her bulguyu kaynak belgelerle karşılaştırdı, biri de kapsamı kontrol etti: tablodaki her benzersiz içgörü, satırlarının yaklaşık %85’i. On altı ham parti on doğrulanmış partiye dönüştü; içgörü başına ortalama 1,8 sorun çıktı.

> Bulgular, içgörülerin sahibi olan ekibe partiler halinde gitti; ilk parti, içgörülerin hiç sonuç döndürmeyen %3,6’sıydı.

## Birleştirmeden önce tekrar oynatma

Sohbetteki bir değişiklik demoyla değil, gerçek sorularla test edilir. Bir düzenek sohbet döngüsünü üretim verisine karşı, tüm yazmalar engellenmiş halde süreç içinde çalıştırır ve servisin kurduğu sistem istemini birebir kurar. Sahte bir model ve gerçek araçlarla kontroller deterministik olur; gerçek modelle canlı olur. Gerçek konuşmalar, pull request taslaktan çıkmadan önce hem main’de hem dalda tekrar oynatılır; yayından sonra değil.

Küçük bir pytest eklentisi test takımını yerel MongoDB ve Redis’e yönlendirir; böylece 169 ile 1.881 test arası koşular Docker’sız çalışır.

## Sistemin üretmediği bir sayı

200 dönmesi test değildir. Kullanıcının göreceği her sayıyı başka yoldan hesapladığım bir sayıyla karşılaştırırım: sınırsız ve sayfalı API sorguları, kampanya düzeyinde bağımsız bir sorgu ya da bir tablo üzerinde pandas. Kendi yeniden deneme mantığımın her ürünü kampanya başına bir satıra böldüğünü böyle buldum: “en çok harcayan 10 ürün” cevabı, gerçekteki 10 ürünün yalnızca 3’ünü içeriyordu. Düzeltmeden sonra aynı soru, 64.510 satır üzerinden kendi yaptığım toplamla birebir tuttu.

Hikâyenin tamamı [Agent answers that match the account](https://cengizhandemiir.github.io/work/google-ads-ground-truth/) yazısında (İngilizce).

## Önce puanlama, sonra okuma

Bazı cevaplar tek bir sayı değildir. Onlar için daha güçlü bir model her cevabı beş noktada puanlar: sayılar doğru mu; metrik, kapsam ve tarihler doğru mu; gereken yerde uyarıyor mu; yapamadığını söylüyor mu; işi görüyor mu. Yanında ucuz kontroller koşar: cevaba sızmış bir token, başka bir hesabın satırları, ham alan adları, yanlış dilde bir cevap. İşaretlenen her cevabı kendim okurum.

Canlı reklam API’leri üzerinde çalışan bir sohbette, gerçek müşteri sorularından türetilmiş yedi pazarlamacı personasıyla yapılan bir test turunda her kontrolü geçen vakalar 15’te 3’ten 15’te 6’ya çıktı, başarısız kontroller 25’ten 10’a indi. Düzeltmelerden biri, 100 kat yüksek gösterilen para tutarlarıydı: [Testing a live-data chat, one fix per finding](https://cengizhandemiir.github.io/work/expert-test-round/) (İngilizce).

## Küçük örnekler, sabit sınırlar

Yaklaşık 40 örnekte sıfır hata temiz görünür. Ama %95 güvenle hâlâ %9’a yakın bir hata oranına izin verir; bu yüzden “%1’in altında” yazmadım, iddia 6.720 çağrılık daha büyük bir değerlendirmeyi bekledi.

Canlı model koşuları para tutar. Her deney bir tahmin ve sabit bir sınırla başlar, ancak ben onayladıktan sonra koşar ve betikteki bir koruma onu sınırın altında durdurur. Cevap netleştiğinde koşu erken biter.

## Sayılar hayır dediğinde durmak

Ölçümler dört fikri durdurdu:

- **Düşünme seviyesi seçici:** cevap başına 16,5, 19,9 ve 23,3 sn, kullanıcının göreceği bir fark olmadan.
- **Takip sorusu önerileri:** her turda 1,0–1,9 sn fazladan.
- **Kod modunda araç çağırma:** 28 koşunun 28’inde doğru, ama kolay sorularda daha yavaş.
- **Daha yeni bir sohbet modeli:** cevabın tamamını sonda tek seferde gönderiyordu; toplam süre aynıyken bile daha yavaş hissettiriyordu.

En uzunu [Choosing the model by measurement](https://cengizhandemiir.github.io/work/choosing-the-model/) yazısında (İngilizce).

## Bende kalanlar

- Commit, push, pull request ve bilet değişiklikleri yalnızca ben söyleyince olur.
- Her diff’i commit’ten önce editörün diff görünümünde kendim okurum.
- Üretim veritabanlarına ve sunuculara erişim bende kalır. Bir ajan üretim ayarlarını bir servisin ortam dosyasından okumayı önerdiğinde hayır dedim.
- Bir ajanın test için üretimde oluşturduğu veri yalnızca benim sözümle silinir ve silindiği kontrol edilir.
- Takım arkadaşlarımın inceleme yorumlarına cevapları kendim yazarım.

## Küçük diff, yazılı test

Ajan benim kurallarımla çalışır: sorunu çözen en küçük değişiklik, testler de bu boyuta dahil; her pull request’te tam olarak neyin koştuğunu ve ne döndüğünü söyleyen bir test senaryosu. Haziran 2026’dan beri birleşen 384 pull request’imin 311’inde bu bölüm var; 126’sında hazır çalıştırılabilir bir curl, 58’inde de yolda bulunanların listesi.

## Ajan yanıldığında

Ajan oturumlar arasında, her biri tek bir bilgi taşıyan kısa notlar tutar; ağustostan beri yaklaşık 130 tane. Hataları da bu notlara girer. Bir keresinde bir kontrolü eksik olan bir dal, üretimde üç test sohbeti oluşturdu. Benim sözümle silindiler ve silindikleri doğrulandı.

Bu sitedeki her yazı bu döngüden geçti. [Yazılara göz at](https://cengizhandemiir.github.io/work/).
