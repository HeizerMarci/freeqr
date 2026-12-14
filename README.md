# QR-kód generátor

Ingyenes, statikus QR-kód generátor, ami GitHub Pages-en is fut. Minden a böngészőben készül.

## Fájlok

```
index.html              főoldal (generátor, API-leírás, GYIK)
api/index.html          link-API: linkből generál, a képet adja vissza
assets/qr-core.js       közös QR-motor (tartalom, stílusok, SVG/PNG)
assets/vendor/qrcode.js qrcode-generator 1.4.4 (MIT), helyben, CDN nélkül
```

## Link-API

```
https://<felhasználó>.github.io/<repo>/api/?data=https://example.com
https://<felhasználó>.github.io/<repo>/api/?type=wifi&ssid=Otthon&pass=titok&size=1024
https://<felhasználó>.github.io/<repo>/api/?data=Szia&style=dots&eyes=circle&fg=1e3a8a&format=svg
https://<felhasználó>.github.io/<repo>/api/?data=https://example.com&download=1&filename=plakat
```

Paraméterek: `data`, `type` (url, text, wifi, email, phone, sms, vcard) és a típus mezői,
`format` (png/svg), `size` (64–4096), `ecc` (L/M/Q/H), `fg`, `bg` (hex # nélkül, vagy `transparent`),
`eyecolor`, `style` (square/rounded/dots), `eyes` (square/rounded/circle), `margin` (0–10),
`download=1`, `filename`. A teljes lista a főoldal API-részében van.

**Korlát:** a GitHub Pages csak statikus fájlokat szolgál ki, ezért az API böngészőben működik
(megnyitáskor a kép a böngészőben készül el). `<img src>`-ként vagy `curl`-lel nem ad vissza képfájlt.

A főoldal ugyanezekkel a paraméterekkel előre kitöltve nyílik meg (megosztható szerkesztő-link).
