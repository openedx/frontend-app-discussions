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
  let items;

  beforeEach(() => {
    document.body.innerHTML = '<div><button>one</button><button>two</button><button>three</button></div>';
    items = document.querySelectorAll('button');
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it.each([
    ['ArrowDown', 'the next item', 2],
    ['ArrowUp', 'the previous item', 0],
    ['Enter', 'the same item', 1],
  ])('%s leaves the focus on %s', (key, _name, expected) => {
    items[1].focus();
    handleKeyDown({ key, target: items[1] });
    expect(document.activeElement).toBe(items[expected]);
  });

  it.each([
    ['ArrowUp', 'first', 0],
    ['ArrowDown', 'last', 2],
  ])('%s on the %s item keeps the focus there', (key, _name, index) => {
    items[index].focus();
    handleKeyDown({ key, target: items[index] });
    expect(document.activeElement).toBe(items[index]);
  });
});
