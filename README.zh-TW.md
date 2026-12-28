# 過期套件檢查 expired-packages

[English](README.md)

**你的專案裝了幾個過期套件？** 貼上 `package.json`，拿一張收據：哪些套件的漏洞公開很久了，npm 上的最新版卻還沒修，還有可以換成什麼。

**[打開網站](https://puddingcrystal520.github.io/expired-packages/)**

- 檔案只在瀏覽器裡處理，不會上傳。
- 支援 `package-lock.json`，連間接安裝的套件都抓得到。
- 每天自動更新數據。
- 結果可以做成圖片分享，介面有中文和英文。

## 上榜條件

四項都要符合：

1. 每週下載超過 10 萬次
2. 有中風險以上的已公開漏洞
3. 漏洞公開超過 90 天
4. npm 的 `latest` 版本仍在受影響範圍內

上榜不代表你的專案一定會被攻擊，要看你怎麼使用它。沒上榜也不代表沒有漏洞。

我們催的是還在安裝的人，不是維護者。很多維護者是無償付出，停止維護是他們的自由。

## 推薦標準

替代套件要符合這些條件才會推薦：

1. 能做到原套件的主要用途
2. 沒有已知未修的中風險以上漏洞
3. 每週下載超過 10 萬次，而且一年內有發新版
4. 能真的降低原本的風險，不是換一個有同樣問題的

Node.js 版本、框架和授權條款請對照自己的專案確認。找不到合適的，就直接寫沒有。

這些是撰寫說明時人工檢查的，每天的自動更新不會重查。

## 在自己的電腦上跑

需要 Node 22 以上，更新數據另外需要 `unzip`。

```sh
npm install
npm start          # 開啟網頁
npm run update     # 重新抓數據，會下載約 230 MB
npm test
```

## 列錯了嗎？

請開 issue 並附上證據，例如修好的版本或公告的更正。

- `data/notes.json`：每個套件的問題說明與替代方案，人工撰寫
- `data/excluded.json`：不該上榜的套件與原因
- `data/pending.json`：符合條件、等人確認的新套件，確認並寫好說明才會上榜
- `data/fixed.json`：最新版已不受影響的套件

## 資料來源

漏洞資料來自 [GitHub Advisory Database](https://github.com/advisories)（CC BY 4.0），經由 [OSV.dev](https://osv.dev) 取得。下載量與版本資料來自 npm。

程式碼採用 [MIT 授權](LICENSE)。
