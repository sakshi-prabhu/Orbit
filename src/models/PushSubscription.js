// One browser that agreed to receive Orbit notifications.
//
// When you click "Turn on notifications", the browser asks its push service
// (Google's for Chrome, Mozilla's for Firefox, Apple's for Safari) for an
// "address" for this site: the endpoint URL plus two keys. We store that here.
// To notify you, the server sends an encrypted message to the endpoint, and the
// push service delivers it to your browser, even if the Orbit tab is closed.
//
// One user can have several (laptop, phone...), so we notify every one of them.
import mongoose from "mongoose";

const pushSubscriptionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    // unique: one browser = one row. If someone else logs in on the same browser,
    // the row moves over to them instead of being duplicated.
    endpoint: { type: String, required: true, unique: true },
    keys: {
      p256dh: { type: String, required: true }, // used to encrypt the message for this browser
      auth: { type: String, required: true }, // a shared secret, also used for the encryption
    },
  },
  { timestamps: true }
);

export default mongoose.models.PushSubscription ||
  mongoose.model("PushSubscription", pushSubscriptionSchema);
