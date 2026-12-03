# Streaming cost estimate (DEFERRED — needs owner cost approval)

Research date: **2026-12-03**. This is an estimate for planning, not a quote. No account has been created and nothing has been spent. Check prices against the providers' pages before approving anything.

## Provider list prices found
| Provider | What it covers | Price found | Source |
|---|---|---|---|
| **LiveKit Cloud** (WebRTC rooms: video calls and co-streaming) | Build plan: 5,000 WebRTC minutes included. Ship: 150,000 included, then $0.0005/min. Scale: 1.5M included, then $0.0004/min. Sessions have a 10-second minimum. Metered on time plus data transfer | Plan fees not captured. Check the pricing page | https://livekit.com/pricing · https://docs.livekit.io/home/cloud/pricing/ · https://livekit.com/blog/the-end-of-participant-minute |
| **Mux Video** (one-to-many live stream: ingest, encode, deliver) | Encoding about $0.032/min (first 5,000 min, ≤720p), $0.040/min at 1080p (pages vary by date). Delivery: first 100,000 min/month free, then about $0.0008/min at 720p *(secondary)*. Storage is billed per minute per month | Varies | https://www.mux.com/pricing · https://www.mux.com/docs/pricing/video · https://mux.com/blog/price-drop |

## Worked example (illustrative arithmetic only)
Assume one creator room streams **4 sessions/week × 60 min** at 720p with an average of **25 viewers**. That's 960 broadcast minutes/month and 24,000 viewer-minutes/month.

- **Mux:** encoding 960 × $0.032 ≈ **$30.72/month**. Delivery of 24,000 viewer-minutes stays inside the 100,000 free minutes, so **$0**. Storage of the auto-created recordings is extra; budget about $5 or turn recording off. **About $31–36/month per active streaming room.**
- **LiveKit (interactive co-host room):** 4 hosts × 960 min = 3,840 participant-minutes. That fits the Build allotment (5,000), but bandwidth metering can apply. **$0 to low tens of dollars**, depending on plan and data transfer.

**Break-even:** one Creator Studio monthly subscriber ($34.99) roughly covers one streaming room's Mux encoding, before processor fees. Streaming should therefore be a Creator Studio feature, and only after Creator Studio has paying users.

## Gate (owner rule)
Enable streaming only when all of these are true:
1. The owner approves a monthly cap in writing (suggested starting cap: $50/month).
2. At least 2 paying Creator Studio subscribers exist.
3. Rights and moderation review for live video is done: DMCA process, minor safety, reporting live content.
4. A TURN/egress plan and usage alerts are configured.
