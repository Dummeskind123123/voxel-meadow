# Voxel Meadow

A voxel sandbox for the browser with weapons, weather, water and multiplayer. Written in plain JavaScript and WebGL2, no build step.

**Contains graphic violence. Not suitable for children.**

Play it on a PC with mouse and keyboard, in a current version of Chrome or Edge.

## Playing with friends

1. One player clicks **Play with friends**, then **Open my own world**, and sends the invite link or the code.
2. The others open the link or enter the code and click **Join**.

The world runs in the browser of the player who opened it. When that player leaves, the round ends. Players connect directly to each other (WebRTC, using [PeerJS](https://peerjs.com)), so they can technically see each other's IP address. Only play with people you know.
