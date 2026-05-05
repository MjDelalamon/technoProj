import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';

export async function logActivity(businessId: string, userId: string, userName: string, action: string, details: string) {
  try {
    await addDoc(collection(db, 'activity_logs'), {
      businessId,
      userId,
      userName,
      action,
      details,
      timestamp: serverTimestamp()
    });
  } catch (err) {
    console.error("Failed to log activity:", err);
  }
}
