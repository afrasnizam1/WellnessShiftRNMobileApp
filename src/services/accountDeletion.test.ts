const callOrder: string[] = [];

const mockFirestoreDelete = jest.fn(async () => {
  callOrder.push('firestore');
});

const mockAuthDelete = jest.fn(async () => {
  callOrder.push('auth');
});

const mockEmptySnap = { empty: true, docs: [] as unknown[], size: 0, exists: () => false, data: () => undefined };

function mockDocRef() {
  return {
    delete: mockFirestoreDelete,
    collection: () => mockCollectionRef(),
    set: jest.fn(async () => undefined),
    get: async () => mockEmptySnap,
  };
}

function mockQuery() {
  return {
    limit: () => ({
      get: async () => mockEmptySnap,
    }),
    get: async () => mockEmptySnap,
    where: () => mockQuery(),
  };
}

function mockCollectionRef(): ReturnType<typeof mockQuery> & {
  doc: () => ReturnType<typeof mockDocRef>;
} {
  return {
    ...mockQuery(),
    doc: () => mockDocRef(),
    where: () => mockQuery(),
  };
}

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('@react-native-firebase/firestore', () => {
  const firestore = () => ({
    collection: () => mockCollectionRef(),
    batch: () => ({
      delete: jest.fn(),
      commit: async () => undefined,
    }),
  });
  (firestore as unknown as { FieldValue: { arrayRemove: (v: string) => string } }).FieldValue = {
    arrayRemove: (v: string) => v,
  };
  return { __esModule: true, default: firestore };
});

let mockLastSignIn = new Date().toISOString();

jest.mock('@react-native-firebase/auth', () => {
  const auth = () => ({
    currentUser: {
      uid: 'user-1',
      delete: mockAuthDelete,
      providerData: [{ providerId: 'password' }],
      metadata: { lastSignInTime: mockLastSignIn },
    },
    revokeToken: jest.fn(async () => undefined),
  });
  return { __esModule: true, default: auth };
});

jest.mock('./firebaseReady', () => ({
  isFirebaseReady: () => true,
}));

const mockDeleteAccountData = jest.fn<Promise<{ ok: boolean } | null>, []>(async () => {
  const err = new Error('not deployed') as Error & { code: string };
  err.code = 'functions/not-found';
  throw err;
});

jest.mock('./cloudFunctions', () => ({
  cloudFunctions: { deleteAccountData: () => mockDeleteAccountData() },
}));

jest.mock('./authSession', () => ({
  signOutCurrentUser: jest.fn(async () => undefined),
}));

import { deleteCurrentUserAccount } from './accountDeletion';

describe('deleteCurrentUserAccount', () => {
  beforeEach(() => {
    mockLastSignIn = new Date().toISOString();
    callOrder.length = 0;
    mockFirestoreDelete.mockClear();
    mockAuthDelete.mockClear();
    mockAuthDelete.mockImplementation(async () => {
      callOrder.push('auth');
    });
    mockFirestoreDelete.mockImplementation(async () => {
      callOrder.push('firestore');
    });
    mockDeleteAccountData.mockClear();
  });

  it('uses the server wipe when it is deployed, then deletes Auth', async () => {
    mockDeleteAccountData.mockImplementationOnce(async () => {
      callOrder.push('server');
      return { ok: true };
    });
    await deleteCurrentUserAccount();
    expect(mockFirestoreDelete).not.toHaveBeenCalled();
    expect(callOrder).toEqual(['server', 'auth']);
  });

  it('keeps the account when the server wipe fails', async () => {
    mockDeleteAccountData.mockImplementationOnce(async () => {
      const err = new Error('boom') as Error & { code: string };
      err.code = 'functions/internal';
      throw err;
    });
    await expect(deleteCurrentUserAccount()).rejects.toThrow('your account has been kept');
    expect(mockAuthDelete).not.toHaveBeenCalled();
  });

  it('keeps the account when any client-side delete fails', async () => {
    mockFirestoreDelete.mockImplementation(async () => {
      const err = new Error('denied') as Error & { code: string };
      err.code = 'firestore/permission-denied';
      throw err;
    });
    await expect(deleteCurrentUserAccount()).rejects.toThrow('your account has been kept');
    expect(mockAuthDelete).not.toHaveBeenCalled();
  });

  it('deletes Firestore data before Auth deletion', async () => {
    await deleteCurrentUserAccount();
    expect(mockFirestoreDelete).toHaveBeenCalled();
    expect(mockAuthDelete).toHaveBeenCalledTimes(1);
    expect(callOrder.indexOf('firestore')).toBeGreaterThanOrEqual(0);
    expect(callOrder.indexOf('firestore')).toBeLessThan(callOrder.indexOf('auth'));
  });

  it('throws a friendly error when Auth requires a recent login', async () => {
    mockAuthDelete.mockRejectedValueOnce({ code: 'auth/requires-recent-login' });
    await expect(deleteCurrentUserAccount()).rejects.toThrow('please sign out, sign back in');
  });

  it('deletes nothing when the last sign-in is too old', async () => {
    mockLastSignIn = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    await expect(deleteCurrentUserAccount()).rejects.toThrow('Nothing has been deleted.');
    expect(mockFirestoreDelete).not.toHaveBeenCalled();
    expect(mockAuthDelete).not.toHaveBeenCalled();
  });
});
