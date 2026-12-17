// SWAS_MASKS and OFFSETS are built based on a 101x plot, but they will work for any sized plot
const SWAS_MASKS = [24804541, 30604951];

const PLOT_SIZE_XZ = 101;
const PLOT_SIZE_Y = 102; // idk why it's 1 block higher on y axis

// the bottom right block of a hypixel plot doesn't start at (0, 0, 0). this is to align all coordinates (it actually works with all hypixel plots since theyre relatively the same)
const OFFSET_X = 53;
const OFFSET_Y = -94;
const OFFSET_Z = 38;

// stores whether or not there's a block at this index (packed coordinate)
const blocks = new Uint8Array(PLOT_SIZE_XZ * PLOT_SIZE_Y * PLOT_SIZE_XZ);

// reset everything on game join
register('packetReceived', (packet) => {
    if (packet instanceof net.minecraft.network.protocol.game.ClientboundLoginPacket) {
        blocks.fill(0);
    }
});

function coordsToIndex(x, y, z) {
    if (x < 0 || x >= PLOT_SIZE_XZ) return -1;
    if (y < 0 || y >= PLOT_SIZE_Y) return -1;
    if (z < 0 || z >= PLOT_SIZE_XZ) return -1;

    const index = (x * PLOT_SIZE_XZ * PLOT_SIZE_Y) + (y * PLOT_SIZE_XZ) + z;

    return index;
}

function indexToCoords(index) {
    const x = Math.floor(index / (PLOT_SIZE_XZ * PLOT_SIZE_Y));
    const remainder = index % (PLOT_SIZE_XZ * PLOT_SIZE_Y);
    const y = Math.floor(remainder / PLOT_SIZE_XZ);
    const z = remainder % PLOT_SIZE_XZ;

    return { x, y, z };
}

function logAllFields(obj) {
    let fields = obj.class.getDeclaredFields();

    fields.forEach((field) => {
        field.setAccessible(true);

        console.log(`${field}: ${field.get(obj)}`);
    });
}

register('packetReceived', (packet, event) => {
    if (packet instanceof net.minecraft.network.protocol.game.ClientboundBlockUpdatePacket) {
        const name = packet.getBlockState().getBlock().getDescriptionId()
        const pos = packet.getPos();
        const x = pos.getX();
        const y = pos.getY();
        const z = pos.getZ();
        const index = coordsToIndex(x + OFFSET_X, y + OFFSET_Y, z + OFFSET_Z);

        if (index == -1) return;
        if (name == 'block.minecraft.air') blocks[index] = 0;
        else blocks[index] = 1;

        detectSwastikas(index);
    }
});

function detectSwastikas(index) {
    const bitboards = generateBitboards(index);

    // ChatLib.chat(bitboards.toString(2));
    // ChatLib.chat(bitboards.toString(2)[12]);

    for (let i = 0; i < bitboards.length; i++) {
        const bitboard = bitboards[i];

        for (let j = 0; j < SWAS_MASKS.length; j++) {
            // 0010010 1100010 (xor)
            let xor = bitboard ^ SWAS_MASKS[j]; // xor between bitboard and SWAS_MASKS[j] to find bit diff, then bitCount
            let diff = 0;

            while (xor != 0) {
                diff++;
                xor &= (xor - 1);
            }

            // search for an exact match. if you do like bitboard & SWAS_MASKS[j], it will trigger for a filled 5x5 square
            // old: if (bitboard == SWAS_MASKS[j])
            if (diff == 0) notifySwastika(diff, index, '&c');
            else if (diff < 2) notifySwastika(diff, index, '&6');
            else if (diff < 3) notifySwastika(diff, index, '&e');
        }
    }
}

function notifySwastika(diff, index, color) {
    const { x, y, z } = indexToCoords(index);

    ChatLib.chat(`&8[&6swas-dihtect&8] ${color}Found S${diff} swastika at &a(${x - OFFSET_X}, ${y - OFFSET_Y}, ${z - OFFSET_Z})!`);
}

const DELTA_X = PLOT_SIZE_XZ * PLOT_SIZE_Y;
const DELTA_Y = PLOT_SIZE_XZ;
const DELTA_Z = 1;

function generateBitboards(index) {
    return [...generateXBitboards(index), ...generateYBitboards(index), ...generateZBitboards(index)];
}

function generateXBitboards(index) {
    let tl = index - (4 * DELTA_X) + (4 * DELTA_Y);
    let bitboards = [];

    for (let i = 0; i < 5; i++) {
        for (let j = 0; j < 5; j++) {
            let bitboard = 0;
            let block = tl;

            for (let k = 0; k < 5; k++) {
                for (let l = 0; l < 5; l++) {
                    if (blocks[block] == 1) bitboard |= (1 << (k * 5 + l));

                    block += DELTA_X;
                }

                block -= (5 * DELTA_X)
                block -= DELTA_Y;
            }

            bitboards.push(bitboard);

            tl += DELTA_X;
        }

        // bring back the tl from traveling in rows
        tl -= 5 * DELTA_X;

        // now update the tl column wise
        tl -= DELTA_Y;
    }

    return bitboards;
}

function generateYBitboards(index) {
    let tl = index - (4 * DELTA_X) + (4 * DELTA_Z);
    let bitboards = [];

    for (let i = 0; i < 5; i++) {
        for (let j = 0; j < 5; j++) {
            let bitboard = 0;
            let block = tl;

            for (let k = 0; k < 5; k++) {
                for (let l = 0; l < 5; l++) {
                    if (blocks[block] != 0) bitboard |= (1 << (k * 5 + l));

                    block += DELTA_X;
                }

                block -= (5 * DELTA_X)
                block -= DELTA_Z;
            }

            bitboards.push(bitboard);

            tl += DELTA_X;
        }

        // bring back the tl from traveling in rows
        tl -= 5 * DELTA_X;

        // now update the tl column wise
        tl -= DELTA_Z;
    }

    return bitboards;
}

function generateZBitboards(index) {
    let tl = index - (4 * DELTA_Z) + (4 * DELTA_Y);
    let bitboards = [];

    for (let i = 0; i < 5; i++) {
        for (let j = 0; j < 5; j++) {
            let bitboard = 0;
            let block = tl;

            for (let k = 0; k < 5; k++) {
                for (let l = 0; l < 5; l++) {
                    if (blocks[block] != 0) bitboard |= (1 << (k * 5 + l));

                    block += DELTA_Z;
                }

                block -= (5 * DELTA_Z)
                block -= DELTA_Y;
            }

            bitboards.push(bitboard);

            tl += DELTA_Z;
        }

        // bring back the tl from traveling in rows
        tl -= 5 * DELTA_Z;

        // now update the tl column wise
        tl -= DELTA_Y;
    }

    return bitboards;
}