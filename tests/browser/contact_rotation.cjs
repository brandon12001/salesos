const assert = require('node:assert/strict');

module.exports = async function testContactRotation({a, saved, state, restore, nav, core}) {
  const dock = a.getByRole('region', {name: 'Call outcomes'});
  const who = a.locator('.focus-who');
  const daysAgo = days => {
    const date = new Date();
    date.setDate(date.getDate() - days);
    return core.today(date);
  };

  for (const intelligenceMode of [2, 1]) {
    const fixture = core.newState();
    Object.assign(fixture.settings, {
      intelligenceMode, intelligenceWorkStart: 0, intelligenceWorkEnd: 1440,
      intelligenceWorkDays: 127, coldCallMode: 1, kpiFirstMode: 0, reserveAutoActivate: 0
    });
    function make(company, contact, mobile) {
      return core.createLead(fixture, {
        company, contact, mobile, title: 'CFO', email: 'finance@' + company.split(' ')[1].toLowerCase() + '.example',
        crmClearance: 'cleared', crmCheckedAt: core.today(), readiness: 1
      });
    }
    const atlas = make('Fictional Atlas Ltd', 'Alex Fictional', '07700900101');
    const colleague = core.addContact(fixture, atlas, {name: 'Blair Fictional', title: 'Managing Director', mobile: '07700900102'});
    const other = make('Fictional Bracken Ltd', 'Casey Fictional', '07700900103');
    const first = fixture.tasks.find(t => t.leadId === atlas.id);
    first.dueAt = daysAgo(12);
    fixture.tasks.find(t => t.leadId === other.id).dueAt = daysAgo(6);

    await restore(a, fixture);
    await nav(a, 'Focus Mode');
    await a.getByRole('button', {name: 'Return to current recommended task', exact: true}).click();
    await who.filter({hasText: 'Alex Fictional'}).waitFor();
    await a.keyboard.press('n');
    // A different company already has an overdue call. The real next card must
    // now show the colleague, without queue selection or manual navigation.
    await who.filter({hasText: 'Blair Fictional'}).waitFor();
    await saved(a);
    const openTask = await dock.getAttribute('data-task-id');
    const afterFirst = await state(a);
    const rotation = afterFirst.tasks.find(t => t.id === openTask);
    assert.equal(rotation.leadId, atlas.id);
    assert.equal(rotation.contactId, colleague.id);
    assert.equal(rotation.methodId, colleague.methods[0].id);
    assert.equal(afterFirst.activities.filter(ev => ev.type === 'Call').length, 1);
    await dock.getByRole('button', {name: 'Copy number', exact: true}).click();
    assert.equal(await a.evaluate(() => navigator.clipboard.readText()), '+447700900102');

    await dock.getByRole('button', {name: /^No answer/}).click();
    await who.filter({hasText: 'Casey Fictional'}).waitFor();
    await saved(a);
    const afterPass = await state(a);
    const calls = afterPass.activities.filter(ev => ev.type === 'Call');
    assert.deepEqual(calls.map(ev => ev.contactId), [atlas.contacts[0].id, colleague.id]);
    assert.ok(calls.every(ev => ev.leadId === atlas.id && ev.outcome === 'No answer'));
    const nextAtlas = afterPass.tasks.filter(t => t.leadId === atlas.id && t.status === 'pending');
    assert.ok(nextAtlas.some(t => t.dueAt > core.today()), 'Completing the pass preserves future cadence');
    assert.ok(nextAtlas.every(t => t.type !== 'call' || t.dueAt > core.today()), 'Nobody is called twice in the same pass');
    assert.equal(afterPass.leads.find(l => l.id === atlas.id).readiness, 1);
  }
  console.log('PASS: No Answer shows the next named colleague with their own number; an exhausted company returns to its cadence in regular and Intelligence Focus.');
};
