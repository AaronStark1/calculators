import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';

@Component({
  selector: 'app-emi-calculator',
  standalone: true,
  imports: [FormsModule, CommonModule],
  templateUrl: './emi-calculator.html'
})
export class EmiCalculator {
  // Input fields
  loanAmount: number = 0;
  interestRate: number = 0;
  tenure: number = 0;
  
  // Result field
  emiResult: number | null = null;

  constructor(private router: Router) {
    // REQUIREMENT: Allow access only after successful login
    const isLoggedIn = sessionStorage.getItem('isLoggedIn');
    if (!isLoggedIn) {
      alert("Unauthorized access! Please login first.");
      this.router.navigate(['/login']);
    }
  }

  calculateEMI() {
    // Formula: [P x R x (1+R)^N]/[(1+R)^N-1]
    // P = Principal, R = Monthly Interest, N = Months
    
    const P = this.loanAmount;
    const R = (this.interestRate / 12) / 100; // Monthly interest rate
    const N = this.tenure * 12; // Converting years to months

    if (P > 0 && R > 0 && N > 0) {
      const emi = (P * R * Math.pow(1 + R, N)) / (Math.pow(1 + R, N) - 1);
      this.emiResult = parseFloat(emi.toFixed(2)); // Round to 2 decimal places
    }
  }

  logout() {
    sessionStorage.clear(); // Clear login status and user data
    this.router.navigate(['/']);
  }
}
