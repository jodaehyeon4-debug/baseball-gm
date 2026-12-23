# 단장 일지
가상의 여섯 구단이 겨루는 호남 리그에서 단장이나 감독이 되어 팀을 꾸리는 야구 게임입니다. 선수마다 투구폼과 타격폼이 다릅니다. 구단 운영, 경기 지휘, 경기 중 직접 서는 3D 타석과 마운드, 3D 훈련장, 분석실, 육성 연구소와 코치진, 여섯 명까지 함께하는 리그가 있습니다.

## 돌려 보기
빌드가 없습니다. 이 폴더에서 `python3 -m http.server 8000`을 켜고 `http://localhost:8000`을 엽니다. 파일을 바로 두 번 눌러 열면 3D 훈련장이 열리지 않습니다.

GitHub Pages나 내 컴퓨터에서 열면 저장은 그 브라우저에만 됩니다. 다른 컴퓨터로 옮길 때는 설정의 '저장 글 복사'를 씁니다.

## 폴더
- `js/` 게임. 셈은 `core, players, form(폼과 구종 위력), ball(타구와 수비), game, league, office, story, staff(코치, 연구소, 군 복무)`, 화면은 `ui, screens, winter, lab(분석실), live, park, main`, 3D 훈련장과 직접 승부는 `gym, gymdata`, 함께 리그는 `coop`
- `gym/` 훈련장의 3D 엔진과 모형
- `test/` 시험. `node test/cal.mjs`는 리그 평균, 나머지 브라우저 시험은 Playwright가 필요하고 `~/gm`에 둔 것으로 봅니다.

## 저작권
투구와 타격 동작은 The OpenBiomechanics Project의 자료(CC BY-NC-SA 4.0)를 고쳐 쓴 것이라 **비영리로만** 쓸 수 있고, 그 밖의 조건도 있습니다. 자세한 것은 [gym/NOTICE.md](gym/NOTICE.md)에 있습니다.
