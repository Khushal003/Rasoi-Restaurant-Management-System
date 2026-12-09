export const homeFor = (role) => ({ owner: '/owner', waiter: '/floor', kitchen: '/kitchen' }[role] || '/login');
