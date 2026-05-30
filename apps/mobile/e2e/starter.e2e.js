describe('MediaHub mobile smoke', () => {
  beforeAll(async () => {
    await device.launchApp({ newInstance: true });
  });

  it('shows key upload controls', async () => {
    await expect(element(by.id('title'))).toBeVisible();
    await expect(element(by.id('chunk-size'))).toBeVisible();
    await expect(element(by.id('parallel-uploads'))).toBeVisible();
    await expect(element(by.id('pick-library-button'))).toBeVisible();
    await expect(element(by.id('capture-photo-button'))).toBeVisible();
  });
});
