# Jae Heung Lee

Personal academic website — Materials Science and Engineering, POSTECH.

- Website: https://jaeheunglee.github.io/
- Editor: https://jaeheunglee.github.io/admin/

## 내용 수정

홈페이지 맨 아래 **Admin login / 관리자 로그인**을 눌러 등록한 계정으로 로그인합니다.
논문, 발표, 과제, 수상, 연구 이미지와 CV를 화면에서 수정할 수 있습니다.

**초안 저장 → 미리보기 → 게시** 순서로 반영합니다. 논문 편수와 번호는 자동 계산됩니다.
CV는 **CV · 파일**에서 PDF를 선택하면 됩니다. 파일명이나 코드를 직접 수정할 필요가 없습니다.

GitHub Pages는 홈페이지와 편집 화면의 디자인·초기 HTML을 제공합니다.
로그인, 비공개 초안, 업로드 파일과 최신 게시 내용은 기존 관리 서버에 보관됩니다.
공개 홈페이지는 게시된 최신 내용을 자동으로 불러옵니다. 관리 서버 연결이 일시적으로 끊기면
저장소에 포함된 게시본이 표시되므로, 관리 서버도 함께 유지해야 합니다.

## 디자인 수정 및 배포

`site/`에 공개 HTML, 스타일, 이미지, 글꼴과 관리자 화면 코드가 있습니다.
`main` 변경 시 GitHub Actions가 GitHub Pages에 배포합니다.
`website.zip`은 준비된 `site/` 파일을 처음 옮기거나 디자인 전체를 갱신할 때 사용하는 임시 패키지입니다.
워크플로가 압축을 풀어 실제 파일을 저장소에 남기고 배포합니다.

비밀번호, 로그인 토큰, 비공개 초안과 관리자 서버 원본은 이 공개 저장소에 포함하지 않습니다.
연구 그림과 논문의 권리는 각 권리자에게 있습니다.
