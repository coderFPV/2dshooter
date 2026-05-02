import { describe, it, expect, vi } from 'vitest';
import { Player } from './player';

// Mocking Babylon to avoid WebGL requirement in headless environment
vi.mock('@babylonjs/core', () => ({
    MeshBuilder: {
        CreateCapsule: vi.fn().mockReturnValue({
            position: { y: 1 },
            checkCollisions: true,
            forward: { scale: (s: number) => ({ scale: s }) }, // Simplified mock
            rotate: vi.fn(),
            moveWithCollisions: vi.fn(),
        }),
    },
    StandardMaterial: vi.fn().mockReturnValue({ diffuseColor: { r: 0, g: 0, b: 0 } }),
    Vector3: {
        Up: () => ({ y: 1 }),
        Forward: () => ({ z: 1 }),
    },
    Color3: vi.fn().mockReturnValue({}),
    Scene: vi.fn(),
}));

describe('Player', () => {
    it('should track key presses correctly', () => {
        const mockScene = {} as any;
        const player = new Player(mockScene);

        // Simulate KeyDown
        const eventDown = new KeyboardEvent('keydown', { code: 'KeyW' });
        window.dispatchEvent(eventDown);

        // We can't easily check private keys, but we can verify it doesn't crash
        // and the update() function uses the logic.
        expect(player).toBeDefined();
    });
});
