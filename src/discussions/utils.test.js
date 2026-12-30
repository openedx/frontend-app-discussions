import { mergeAppConfig } from '@openedx/frontend-base';

import { appId } from '@src/constants';
import { handleKeyDown, isProfileImageEnabled } from './utils';

describe('isProfileImageEnabled', () => {
  afterEach(() => {
    mergeAppConfig(appId, { ENABLE_PROFILE_IMAGE: false });
  });

  it('is off by default', () => {
    expect(isProfileImageEnabled()).toBe(false);
  });

  it.each([
    [true, true],
    ['true', true],
    [false, false],
    ['false', false],
    ['', false],
  ])('given %p, returns %p', (value, expected) => {
    mergeAppConfig(appId, { ENABLE_PROFILE_IMAGE: value });
    expect(isProfileImageEnabled()).toBe(expected);
  });
});

describe('handleKeyDown', () => {
  let list;
  let items;

  const pressKey = (key, target) => {
    const event = {
      key, target, currentTarget: list, preventDefault: jest.fn(),
    };
    handleKeyDown(event);
    return event;
  };

  beforeEach(() => {
    // A flat item, then a group with a nested list, like the topics sidebar.
    document.body.innerHTML = `
      <div id="list">
        <ul>
          <li><a href="#one">one</a></li>
          <li>
            <a href="#group">group title</a>
            <ul>
              <li><a href="#two">two</a></li>
              <li><a href="#three">three</a></li>
            </ul>
          </li>
          <li><a href="#four">four</a><div class="divider"></div></li>
        </ul>
        <button type="button">load more</button>
      </div>`;
    list = document.getElementById('list');
    items = Array.from(list.querySelectorAll('li > a'));
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it.each([
    ['ArrowDown', 'the next item', 3],
    ['ArrowUp', 'the previous item', 1],
    ['Enter', 'the same item', 2],
  ])('%s leaves the focus on %s', (key, _name, expected) => {
    items[2].focus();
    pressKey(key, items[2]);
    expect(document.activeElement).toBe(items[expected]);
  });

  it('moves the focus into and out of a nested list', () => {
    items[0].focus();
    pressKey('ArrowDown', items[0]);
    pressKey('ArrowDown', document.activeElement);
    expect(document.activeElement).toHaveTextContent('two');

    items[3].focus();
    pressKey('ArrowDown', items[3]);
    expect(document.activeElement).toHaveTextContent('four');
  });

  it('stops the page from scrolling when it moves the focus', () => {
    items[0].focus();
    expect(pressKey('ArrowDown', items[0]).preventDefault).toHaveBeenCalled();
  });

  it.each([
    ['ArrowUp', 'first', 0],
    ['ArrowDown', 'last', 4],
  ])('%s on the %s item keeps the focus there', (key, _name, index) => {
    items[index].focus();
    const event = pressKey(key, items[index]);
    expect(document.activeElement).toBe(items[index]);
    expect(event.preventDefault).not.toHaveBeenCalled();
  });

  it('ignores keys pressed on elements that are not list items', () => {
    const button = list.querySelector('button');
    button.focus();
    const event = pressKey('ArrowUp', button);
    expect(document.activeElement).toBe(button);
    expect(event.preventDefault).not.toHaveBeenCalled();
  });
});
