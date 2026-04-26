"""
Parallel enhancement worker.

Spawns ENHANCEMENT_WORKERS concurrent asyncio tasks (default 3).
Each worker independently polls the queue using SELECT FOR UPDATE SKIP LOCKED,
so they never claim the same item.

On Ollama CPU: workers queue up inside Ollama and run sequentially there —
same total throughput, but the pipeline can overlap DB work with Ollama calls
and items that fail don't block the others.

On GPU: genuine parallelism — multiple items processed simultaneously.
"""
import asyncio
import logging
import os

logger = logging.getLogger("enhancement.worker")

POLL_INTERVAL = 30    # seconds when queue is empty
FAST_INTERVAL = 2     # seconds between items when queue is active
WORKER_COUNT = int(os.getenv("ENHANCEMENT_WORKERS", "3"))


async def start_workers():
    """Start WORKER_COUNT parallel worker loops. Call via asyncio.create_task()."""
    logger.info(f"Starting {WORKER_COUNT} enhancement workers")
    await asyncio.gather(*[
        _worker_loop(worker_id=i)
        for i in range(WORKER_COUNT)
    ])


async def _worker_loop(worker_id: int):
    """Single worker loop — runs forever, processes one item per cycle."""
    # Stagger startup so workers don't all hammer the queue at once
    await asyncio.sleep(10 + worker_id * 3)
    logger.info(f"Enhancement worker {worker_id} ready")

    while True:
        try:
            processed = await _run_one(worker_id)
        except Exception as exc:
            logger.error(f"Worker {worker_id} unexpected error: {exc}")
            processed = False

        await asyncio.sleep(FAST_INTERVAL if processed else POLL_INTERVAL)


async def _run_one(worker_id: int) -> bool:
    from app.database import SessionLocal
    from app.ai.enhancement.service import process_next

    db = SessionLocal()
    try:
        return await process_next(db)
    except Exception as exc:
        logger.error(f"Worker {worker_id} db error: {exc}")
        return False
    finally:
        db.close()
