const { test, expect } = require('@playwright/test');

test.describe('비밀친구 매칭', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => window.localStorage.clear());
    await page.goto('/');
    await page.waitForLoadState('networkidle');
  });

  test('초기 화면은 학생 명단 화면이며 학생 수는 0명이다', async ({ page }) => {
    await expect(page.getByTestId('screen-roster')).toBeVisible();
    await expect(page.getByTestId('student-count-badge')).toHaveText('총 0명');
    await expect(page.getByTestId('roster-empty-hint')).toBeVisible();
  });

  test('학생을 추가하면 목록에 표시되고 카운트가 증가한다', async ({ page }) => {
    await page.getByTestId('student-name-input').fill('김민준');
    await page.getByTestId('add-student-btn').click();
    await expect(page.getByTestId('student-count-badge')).toHaveText('총 1명');
    await expect(page.locator('.student-list')).toContainText('김민준');
  });

  test('학생을 삭제하면 목록에서 사라진다', async ({ page }) => {
    await page.evaluate(() => window.__addStudent('이서연'));
    const state = await page.evaluate(() => window.__getState());
    const id = state.students[0].id;
    await page.getByTestId(`delete-student-btn-${id}`).click();
    await expect(page.getByTestId('student-count-badge')).toHaveText('총 0명');
    await expect(page.getByTestId('roster-empty-hint')).toBeVisible();
  });

  test('학생이 3명 미만이면 매칭 버튼이 비활성화된다', async ({ page }) => {
    await page.evaluate(() => {
      window.__addStudent('가');
      window.__addStudent('나');
    });
    await page.getByTestId('nav-btn-match').click();
    await expect(page.getByTestId('run-match-btn')).toBeDisabled();
    await expect(page.getByTestId('match-min-hint')).toBeVisible();
  });

  test('학생 3명 이상 등록 후 매칭하면 자기 자신과 매칭되지 않고 전원이 매칭된다', async ({ page }) => {
    await page.evaluate(() => {
      ['가', '나', '다', '라', '마'].forEach((n) => window.__addStudent(n));
      window.__runMatch();
    });
    const state = await page.evaluate(() => window.__getState());
    const ids = state.students.map((s) => s.id);
    expect(Object.keys(state.matches).length).toBe(ids.length);
    ids.forEach((id) => {
      expect(state.matches[id]).toBeDefined();
      expect(state.matches[id]).not.toBe(id);
      expect(ids).toContain(state.matches[id]);
    });
  });

  test('내 비밀친구 확인 화면에서 카드를 탭하면 이름이 공개되고 다시 탭하면 가려진다', async ({ page }) => {
    await page.evaluate(() => {
      ['철수', '영희', '민수'].forEach((n) => window.__addStudent(n));
      window.__runMatch();
    });
    await page.getByTestId('nav-btn-reveal').click();
    await page.getByTestId('reveal-select').selectOption({ label: '철수' });
    await expect(page.getByTestId('reveal-card')).toBeVisible();
    await expect(page.getByTestId('reveal-card-hint')).toBeVisible();

    await page.getByTestId('reveal-card').click();
    await expect(page.getByTestId('reveal-card-name')).toBeVisible();

    await page.getByTestId('reveal-card').click();
    await expect(page.getByTestId('reveal-card-hint')).toBeVisible();
  });

  test('관리자 화면에 전체 매칭표가 표시된다', async ({ page }) => {
    await page.evaluate(() => {
      ['가', '나', '다'].forEach((n) => window.__addStudent(n));
      window.__runMatch();
    });
    await page.getByTestId('nav-btn-admin').click();
    await expect(page.getByTestId('admin-table')).toBeVisible();
    const rowCount = await page.locator('#admin-table tbody tr').count();
    expect(rowCount).toBe(3);
  });

  test('전체 초기화 버튼을 누르면 확인 후 모든 데이터가 삭제된다', async ({ page }) => {
    await page.evaluate(() => {
      ['가', '나', '다'].forEach((n) => window.__addStudent(n));
    });
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByTestId('reset-all-btn').click();
    await expect(page.getByTestId('student-count-badge')).toHaveText('총 0명');
  });

  test('JSON 내보내기를 클릭하면 백업 파일이 다운로드된다', async ({ page }) => {
    await page.evaluate(() => window.__addStudent('가'));
    const downloadPromise = page.waitForEvent('download');
    await page.getByTestId('export-btn').click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe('secret-friend-match-backup.json');
  });

  test('새 페이지를 열어도 localStorage에 저장된 학생 명단이 유지된다', async ({ page, context }) => {
    await page.evaluate(() => window.__addStudent('영구보존'));
    const newPage = await context.newPage();
    await newPage.goto('/');
    await newPage.waitForLoadState('networkidle');
    await expect(newPage.getByTestId('student-count-badge')).toHaveText('총 1명');
    await expect(newPage.locator('.student-list')).toContainText('영구보존');
  });

  test('매칭 결과가 없으면 내 비밀친구 화면과 관리자 화면에 안내 문구가 보인다', async ({ page }) => {
    await page.evaluate(() => {
      window.__addStudent('가');
      window.__addStudent('나');
      window.__addStudent('다');
    });
    await page.getByTestId('nav-btn-reveal').click();
    await expect(page.getByTestId('reveal-no-match-hint')).toBeVisible();
    await page.getByTestId('nav-btn-admin').click();
    await expect(page.getByTestId('admin-no-match-hint')).toBeVisible();
  });
});
