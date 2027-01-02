import { describe, expect, it } from 'vitest';
import { pageMeta, pageOf, readPaging } from '../src/app/utils/paging';

describe('paging', () => {
  it('returns the first page of the default size when nothing is asked', () => {
    expect(readPaging({}, 50)).toEqual({ page: 1, limit: 50 });
  });

  it('reads page and limit from the address', () => {
    expect(readPaging({ page: '3', limit: '10' }, 50)).toEqual({ page: 3, limit: 10 });
  });

  it.each([{ page: '0' }, { page: 'abc' }, { limit: '0' }, { limit: '101' }, { page: '1.5' }])('refuses %o', (query) => {
    expect(() => readPaging(query, 20)).toThrow();
  });

  it('skips the records of earlier pages', () => {
    expect(pageOf({ page: 3, limit: 10 })).toEqual({ skip: 20, take: 10 });
  });

  it('counts the pages', () => {
    expect(pageMeta({ page: 1, limit: 10 }, 21)).toEqual({ page: 1, limit: 10, dataCount: 21, totalPages: 3 });
    expect(pageMeta({ page: 1, limit: 10 }, 0).totalPages).toBe(0);
  });
});
