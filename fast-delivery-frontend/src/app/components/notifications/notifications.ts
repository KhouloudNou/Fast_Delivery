import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../services/api';
import { interval, Subscription, startWith, switchMap, EMPTY } from 'rxjs';
import { catchError } from 'rxjs/operators';

@Component({
  selector: 'app-notifications',
  imports: [CommonModule, FormsModule],
  templateUrl: './notifications.html',
  styleUrl: './notifications.css',
})
export class Notifications implements OnInit, OnDestroy {
  clientId: string = '';        
  notifs: any[] = [];
  isLoading: boolean = false;
  errorMsg: string = '';
  isStreaming: boolean = false;

  private pollingSub?: Subscription;

  constructor(private api: ApiService, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    
  }

  startNotificationStream(): void {
    if (!this.clientId.trim()) return;

    if (this.pollingSub) {
      this.pollingSub.unsubscribe();
    }

    this.isLoading = true;
    this.errorMsg = '';
    this.isStreaming = true;

    this.pollingSub = interval(3000).pipe(
      startWith(0),
      switchMap(() =>
        this.api.getNotifications(this.clientId).pipe(
          catchError(err => {
            this.errorMsg = 'Erreur de connexion au serveur.';
            this.isLoading = false;
            this.cdr.markForCheck();
            return EMPTY;
          })
        )
      )
    ).subscribe({
      next: (res) => {
        this.notifs = res.notifs || [];
        this.isLoading = false;
        this.errorMsg = '';
        this.cdr.markForCheck();
      }
    });
  }

  onUserSwitch(): void {
    if (this.clientId.trim()) {
      this.notifs = [];
      this.startNotificationStream();
    }
  }

  stopStream(): void {
    if (this.pollingSub) {
      this.pollingSub.unsubscribe();
      this.isStreaming = false;
    }
  }

  ngOnDestroy(): void {
    if (this.pollingSub) {
      this.pollingSub.unsubscribe();
    }
  }
}
