<?php

declare(strict_types=1);

namespace App\Command;

use App\Service\ChunkStorageService;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Output\OutputInterface;

#[AsCommand(name: 'uploads:cleanup')]
final class CleanupUploadsCommand extends Command
{
    public function __construct(private ChunkStorageService $chunkStorage)
    {
        parent::__construct();
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $this->chunkStorage->ensureBaseDirectories();

        $chunkBase = $this->chunkStorage->getChunksBaseDirectory();
        $filesBase = $this->chunkStorage->getFilesBaseDirectory();
        $now = time();

        $staleChunkDirs = 0;
        foreach (glob($chunkBase . '/*') ?: [] as $dir) {
            if (!is_dir($dir)) {
                continue;
            }

            $mtime = filemtime($dir) ?: $now;
            if (($now - $mtime) < 1800) {
                continue;
            }

            foreach (glob($dir . '/*') ?: [] as $filePath) {
                @unlink($filePath);
            }
            @rmdir($dir);
            $staleChunkDirs++;
        }

        $deletedFiles = 0;
        if (is_dir($filesBase)) {
            $iterator = new \RecursiveIteratorIterator(
                new \RecursiveDirectoryIterator($filesBase, \FilesystemIterator::SKIP_DOTS),
                \RecursiveIteratorIterator::CHILD_FIRST
            );

            foreach ($iterator as $item) {
                $path = $item->getPathname();
                if ($item->isFile()) {
                    $mtime = filemtime($path) ?: $now;
                    if (($now - $mtime) > 30 * 86400) {
                        @unlink($path);
                        $deletedFiles++;
                    }
                    continue;
                }

                @rmdir($path);
            }
        }

        $output->writeln(sprintf('Deleted stale chunk directories: %d', $staleChunkDirs));
        $output->writeln(sprintf('Deleted old files: %d', $deletedFiles));
        return Command::SUCCESS;
    }
}
