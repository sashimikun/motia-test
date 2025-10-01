import { exec } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs/promises';
import * as path from 'path';

const execAsync = promisify(exec);

export class GithubService {
  async cloneRepo(repoUrl: string, localPath: string): Promise<void> {
    try {
      await execAsync(`git clone --depth 1 ${repoUrl} ${localPath}`);
    } catch (error) {
      console.error(`Failed to clone repo: ${repoUrl}`, error);
      throw error;
    }
  }

  async analyzeRepo(localPath: string): Promise<any> {
    const files = await this.getAllFiles(localPath);
    const languageStats = this.getLanguageStats(files);
    const readmeContent = await this.getReadmeContent(localPath);

    return {
      totalFiles: files.length,
      languageStats,
      readmeContent,
    };
  }

  private async getAllFiles(dirPath: string, allFiles: string[] = []): Promise<string[]> {
    const files = await fs.readdir(dirPath);

    for (const file of files) {
      const filePath = path.join(dirPath, file);
      if (file === '.git') continue;

      const stat = await fs.stat(filePath);
      if (stat.isDirectory()) {
        await this.getAllFiles(filePath, allFiles);
      } else {
        allFiles.push(filePath);
      }
    }
    return allFiles;
  }

  private getLanguageStats(files: string[]): Record<string, number> {
    const stats: Record<string, number> = {};
    for (const file of files) {
      const ext = path.extname(file);
      if (ext) {
        stats[ext] = (stats[ext] || 0) + 1;
      }
    }
    return stats;
  }

  private async getReadmeContent(repoPath: string): Promise<string | null> {
    const readmeNames = ['README.md', 'README.txt', 'README'];
    for (const name of readmeNames) {
      try {
        const readmePath = path.join(repoPath, name);
        return await fs.readFile(readmePath, 'utf-8');
      } catch (error) {
        // File not found, try the next one
      }
    }
    return null;
  }
}