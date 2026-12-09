const assert = require('node:assert/strict');

module.exports = async function verifyNavigation(browser, url) {
  for (const language of ['et', 'en']) {
    for (const viewport of [{width:393, height:780}, {width:1440, height:900}]) {
      const page = await browser.newPage({viewport, reducedMotion:'reduce'});
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('response', response => {
        if (response.url().startsWith(new URL(url).origin + '/') && response.status() >= 400)
          errors.push(response.status() + ' ' + response.url());
      });
      page.setDefaultTimeout(7000);
      const click = selector => page.locator(selector).click();
      const screen = name => page.locator('#' + name + 'Screen.active').waitFor();
      const progress = index => page.waitForFunction(i => document.querySelector('#progress').textContent === String(i), index);
      try {
        await page.goto(url);
        if (language === 'en') await click('#languageToggle');
        assert.equal(await page.locator('html').getAttribute('lang'), language);
        const date = await page.locator('#openDate').boundingBox();
        const play = await page.locator('#openParty').boundingBox();
        assert(play.y >= date.y + date.height && Math.abs(play.x - date.x) < 1, 'Date above Play');
        assert.equal(await page.locator('#openParty .modeName').textContent(), language === 'et' ? 'Mängi' : 'Play');
        for (const exit of ['#btnBack', '#btnNext', '#btnMenu']) {
          await click('#aboutBtn');
          await screen('about');
          await click(exit);
          await screen('menu');
        }
        await click('#openDate');
        for (const [i, key] of ['MIX','Dating','Spicy','Couples'].entries()) {
          await page.locator('#menuGrid button').nth(i).click();
          await screen('game');
          assert.equal(await page.evaluate(() => State.deckKey), key);
          await click('#btnNext');
          await progress(2);
          await click('#btnBack');
          await progress(1);
          await click('#btnMenu');
          await screen('date');
        }
        await page.locator('#menuGrid button').nth(1).click();
        for (const pos of [2,3]) {
          await page.locator('#deck .swipeCard:last-child .starBtn').press('Enter');
          await progress(pos);
        }
        await click('#btnMenu');
        for (const [i, name] of [[4,'history'],[5,'best']]) {
          await page.locator('#menuGrid button').nth(i).click();
          await screen(name);
          await click('#btnNext');
          assert.equal(await page.locator('#' + name + 'Pos').textContent(), '2');
          await click('#btnBack');
          assert.equal(await page.locator('#' + name + 'Pos').textContent(), '1');
          await click('#btnMenu');
        }
        await click('#btnMenu');
        await click('#openParty');
        for (const key of ['PartyTruth','PartyDare','PartyDareOnly']) {
          await click('[data-deck="' + key + '"].choice');
          if (key !== 'PartyTruth') {
            await screen('setup');
            await page.locator('#playerNames').fill('Mari\nJüri');
            await click('#playerForm button');
            await click('#editPlayers');
            await page.locator('#playerNames').fill('Mari\nLiis');
            await click('#playerForm button');
            assert(await page.locator('#btnNext').isDisabled());
            await click('#spinWheel');
            const player = page.locator('#deck .cardPlayer').last();
            await player.waitFor();
            assert(['Mari','Liis'].includes(await player.textContent()));
          }
          if (key === 'PartyDare') {
            for (const [i, field] of ['desc','dare'].entries()) {
              if (i) await click('#spinWheel');
              await page.locator('#deck .cardChoices button').nth(i).click();
              assert.equal(await page.locator('#deck .desc').last().textContent(),
                await page.evaluate(field => I18n.cardText(State.cards[State.index])[field], field));
              await click('#btnNext');
              await progress(i + 2);
            }
          } else {
            await click('#btnNext');
            await progress(2);
          }
          await click('#btnMenu');
          await screen('party');
        }
        await click('#brandHome');
        await screen('menu');
        assert.deepEqual(errors, []);
        console.log('PASS navigation, card controls, wheel and vertical layout', language, viewport.width);
      } finally {
        await page.close();
      }
    }
  }
};
