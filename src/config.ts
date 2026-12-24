/** Change the game's name here; everything else reads it from this file. */
export const GAME_NAME = 'Counterfeit';
export const TAGLINE = 'One of these toys is a fake.';
/** Prefix for room codes on the public PeerJS broker, so codes don't clash with other apps. */
export const ROOM_PREFIX = 'cntrft-v1-';
/** Address of the shared factory for the website (see cloud/README.md). Empty means every browser keeps its own. Wi-Fi games use the host's own factory instead. */
export const FACTORY_URL = 'https://counterfeit-factory.bobisjim5-real.workers.dev';
export const MAX_PLAYERS = 10;
export const PLAYER_R = 0.42;
