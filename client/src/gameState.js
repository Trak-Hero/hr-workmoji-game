export default function createGameState() {
  return {
    currentScene: 'TownScene',
    player: {
      x: 100,
      y: 100,
      username: 'Player_' + Math.floor(Math.random() * 10000),
      level: 1,
      tokens: 0,
      avatar: 'player_right',
      houseId: ''
    },
    inventory: [],
    equippedItems: '',
    viewingHouseOwner: null,
    isLoggedIn: true,
    socket: null,
    scriptUrl: '',
    bgmTown: null,      // ✅ NEW
    bgmHome: null       // ✅ NEW
  };
}
