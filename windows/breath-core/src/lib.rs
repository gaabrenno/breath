//! Núcleo testável do Breath para Windows: sem APIs exclusivas do Windows e
//! sem Tauri, para compilar e testar também no Linux.

pub mod data;
pub mod http;
pub mod logs;
pub mod paths;
pub mod pin;
pub mod place;
pub mod ring;
pub mod toggle;
pub mod update;
