import { Component } from "@angular/core";
import { getSudoku } from 'sudoku-gen';
import { Sudoku } from "sudoku-gen/dist/types/sudoku.type";
import { PrivateMediaComponent } from "../private-media.component";

type PuzzleCell = { value: string, isCorrect?: boolean }
@Component({
  selector: 'app-sudoku',
  standalone: true,
  imports: [PrivateMediaComponent],
  templateUrl: './sudoku.component.html',
  styleUrls: ['./sudoku.component.scss']
})
export class SudokuComponent {
    private _sudoku!: Sudoku;
    public puzzle: PuzzleCell[][] = [];
    private _solution: string[][] = [];
    public solved = false;

    constructor() {
      this.initSudoku();
    }

    initSudoku(): void {
      this._sudoku = getSudoku('easy');
      const puzzle = this._sudoku.puzzle;
      const solution = this._sudoku.solution;
      for (let i = 0; i < 9; i++) {
        for (let j = 0; j < 9; j++) {
          if (!this.puzzle[i]) this.puzzle[i] = [];
          if (!this._solution[i]) this._solution[i] = [];
          this.puzzle[i][j] = { value: puzzle[i * 9 + j] };
          if (puzzle[i * 9 + j] !== '-') 
            this.puzzle[i][j].isCorrect = true;

          this._solution[i][j] = solution[i * 9 + j];
        }
      }

      this.solved = false;
    }

    onValueChange(rowIndex: number, colIndex: number, value: string): void {
      const expected = this._solution[rowIndex][colIndex];
      this.puzzle[rowIndex][colIndex].isCorrect = value === expected;
      this.solved = this.puzzle.every(row => row.every(cell => cell.isCorrect));
    }
}