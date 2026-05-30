<?php

declare(strict_types=1);

namespace App\Tests\Service;

use App\Service\MagicNumberValidator;
use PHPUnit\Framework\TestCase;

final class MagicNumberValidatorTest extends TestCase
{
    private string $tmpDir;

    protected function setUp(): void
    {
        parent::setUp();
        $this->tmpDir = sys_get_temp_dir() . '/mediahub_magic_' . bin2hex(random_bytes(6));
        mkdir($this->tmpDir, 0775, true);
    }

    protected function tearDown(): void
    {
        $files = glob($this->tmpDir . '/*') ?: [];
        foreach ($files as $file) {
            @unlink($file);
        }
        @rmdir($this->tmpDir);
        parent::tearDown();
    }

    public function testValidatesKnownPngSignature(): void
    {
        $file = $this->tmpDir . '/valid.png';
        $pngHeader = "\x89\x50\x4E\x47\x0D\x0A\x1A\x0A";
        file_put_contents($file, $pngHeader . 'payload');

        $validator = new MagicNumberValidator();

        self::assertTrue($validator->isValid($file, 'png'));
    }

    public function testRejectsInvalidSignatureForExtension(): void
    {
        $file = $this->tmpDir . '/fake.jpg';
        file_put_contents($file, 'NOT_A_JPEG');

        $validator = new MagicNumberValidator();

        self::assertFalse($validator->isValid($file, 'jpg'));
    }
}
